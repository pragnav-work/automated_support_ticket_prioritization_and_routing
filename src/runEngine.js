// runEngine.js - reads every ticket from PostgreSQL, runs the policy engine, writes the decisions back
//   node src/runEngine.js
// Writes routing_decisions (every ticket) and ticket_resolution (routed tickets only).
// resolution_time_minutes is an operational outcome, so existing values are never overwritten.
const { pool } = require("./db");
const { processBatch } = require("./engine");

// Rebuilds the nested incoming-JSON shape from the table rows.
// pg returns NUMERIC as text and TIMESTAMP as a Date, so both are converted here.
const toNumber = v => (v === null || v === undefined ? null : Number(v));

async function main() {
  const { rows } = await pool.query(`
    SELECT t.ticket_id, t.user_id, t.user_type, t.issue_category, t.amount, t.ticket_status,
           to_char(t.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
           t.trip_completed, t.account_access_blocked,
           h.previous_contacts, h.unresolved_hours, h.previous_escalations
    FROM support_tickets t
    LEFT JOIN ticket_history h ON h.ticket_id = t.ticket_id
    ORDER BY t.created_at, t.ticket_id`);

  const incoming = rows.map(r => ({
    ticket_id: r.ticket_id,
    user: { user_id: r.user_id, user_type: r.user_type },
    issue: { category: r.issue_category, amount: toNumber(r.amount), trip_completed: r.trip_completed, account_access_blocked: r.account_access_blocked },
    history: r.previous_contacts === null ? undefined
      : { previous_contacts: r.previous_contacts, unresolved_hours: toNumber(r.unresolved_hours), previous_escalations: r.previous_escalations },
    status: r.ticket_status,
    created_at: r.created_at
  }));

  const decisions = processBatch(incoming);
  const client = await pool.connect();
  const counts = {};
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM routing_decisions");
    await client.query("DELETE FROM ticket_resolution WHERE resolution_time_minutes IS NULL");
    for (const d of decisions) {
      counts[d.disposition] = (counts[d.disposition] ?? 0) + 1;
      await client.query(
        `INSERT INTO routing_decisions
           (ticket_id, disposition, assigned_team, priority, sla_minutes, escalation_reasons, escalation_targets, linked_ticket_id, manual_review_reasons)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [d.ticketId, d.disposition, d.assignedTeam, d.priority, d.sla,
         d.escalation.reasons.map(r => r.code), d.escalation.escalateTo, d.linkedTicketId, d.manualReviewReasons]
      );
      if (d.disposition === "ROUTED") {
        await client.query(
          `INSERT INTO ticket_resolution (ticket_id, assigned_team, priority, escalation_status)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (ticket_id) DO UPDATE
             SET assigned_team = EXCLUDED.assigned_team,
                 priority = EXCLUDED.priority,
                 escalation_status = EXCLUDED.escalation_status`,
          [d.ticketId, d.assignedTeam, d.priority, d.escalation.required ? "Escalated" : "Not Escalated"]
        );
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
  console.log(`Processed ${decisions.length} tickets:`, counts);
}

main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
