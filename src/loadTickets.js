// loadTickets.js - loads incoming JSON tickets into support_tickets + ticket_history
//   node src/loadTickets.js [file]        default: data/tickets_large.json
// Clears the four ticket tables first. Run sql/schema.sql once before this.
const path = require("path");
const { pool } = require("./db");
const { readTicketsFile } = require("./extract");

async function main() {
  const file = process.argv[2] || path.join(__dirname, "..", "data", "tickets_large.json");
  const { tickets, error } = readTicketsFile(file);
  if (error) throw new Error(`${file}: ${error}`);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("TRUNCATE routing_decisions, ticket_resolution, ticket_history, support_tickets");
    for (const t of tickets) {
      await client.query(
        `INSERT INTO support_tickets
           (ticket_id, user_id, user_type, issue_category, amount, ticket_status, created_at, trip_completed, account_access_blocked)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [t.ticket_id, t.user.user_id, t.user.user_type, t.issue.category ?? null, t.issue.amount ?? null,
         t.status, t.created_at, t.issue.trip_completed ?? null, t.issue.account_access_blocked ?? null]
      );
      await client.query(
        `INSERT INTO ticket_history (history_id, ticket_id, previous_contacts, unresolved_hours, previous_escalations)
         VALUES ($1, $2, $3, $4, $5)`,
        ["H" + t.ticket_id.slice(1), t.ticket_id, t.history.previous_contacts, t.history.unresolved_hours, t.history.previous_escalations]
      );
    }
    await client.query("COMMIT");
    console.log(`Loaded ${tickets.length} tickets from ${file}`);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
