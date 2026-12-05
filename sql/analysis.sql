-- analysis.sql : SQL exercises 1-6 (PostgreSQL 16)
-- Run after schema.sql and one seed file:
--   psql -d ticket_routing -f sql/schema.sql -f sql/seed_sample.sql -f sql/analysis.sql
-- Every query works on both seeds. "Sample" results quoted in comments are for seed_sample.sql.

\echo '=== Exercise 1: Ticket volume by issue category ==='
SELECT COALESCE(issue_category, '(missing)') AS issue_category,
       COUNT(*)                               AS total_tickets
FROM support_tickets
GROUP BY COALESCE(issue_category, '(missing)')
ORDER BY total_tickets DESC, issue_category;
-- Sample: Payment 2, Account 1, Safety 1, Technical 1, Trip 1


\echo '=== Exercise 2a: Priority distribution ==='
-- Every ticket counts. Tickets with no row in ticket_resolution fall into "Other / Not Processed".
WITH labelled AS (
    SELECT COALESCE(r.priority, 'Other / Not Processed') AS priority
    FROM support_tickets t
    LEFT JOIN ticket_resolution r ON r.ticket_id = t.ticket_id
)
SELECT priority,
       COUNT(*)                                            AS ticket_count,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2)  AS percentage
FROM labelled
GROUP BY priority
ORDER BY CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3
                       WHEN 'Low' THEN 4 ELSE 5 END;
-- Sample: Critical 1 (16.67), High 2 (33.33), Medium 1 (16.67), Low 1 (16.67), Other 1 (16.67)

\echo '=== Exercise 2b: Why are tickets "Other / Not Processed"? (the investigation) ==='
SELECT d.disposition,
       COUNT(*) AS tickets,
       (ARRAY_AGG(d.ticket_id ORDER BY d.ticket_id))[1:5] AS first_examples
FROM routing_decisions d
WHERE d.disposition <> 'ROUTED'
GROUP BY d.disposition
ORDER BY tickets DESC;
-- Sample: T106 is LINKED_TO_EXISTING (duplicate of open ticket T101) - not an error, no new ticket needed.


\echo '=== Exercise 3: Escalation analysis ==='
-- Reasons are re-derived from the base tables (not read from routing_decisions),
-- so this also acts as an independent check on the JavaScript engine.
WITH routed AS (
    SELECT r.ticket_id, r.priority, r.escalation_status,
           h.previous_contacts, h.unresolved_hours,
           (h.previous_contacts > 3)                              AS repeated_contacts,
           (r.priority = 'High' AND h.unresolved_hours > 2)       AS high_unresolved,
           (r.priority = 'Critical')                              AS critical
    FROM ticket_resolution r
    JOIN ticket_history h ON h.ticket_id = r.ticket_id
)
SELECT COUNT(*) FILTER (WHERE escalation_status = 'Escalated')                                  AS total_escalated,
       COUNT(*)                                                                                 AS routed_tickets,
       ROUND(100.0 * COUNT(*) FILTER (WHERE escalation_status = 'Escalated') / COUNT(*), 2)     AS pct_of_routed,
       ROUND(100.0 * COUNT(*) FILTER (WHERE escalation_status = 'Escalated')
             / (SELECT COUNT(*) FROM support_tickets), 2)                                       AS pct_of_all_tickets,
       COUNT(*) FILTER (WHERE repeated_contacts AND escalation_status = 'Escalated')            AS escalated_repeated_contacts,
       COUNT(*) FILTER (WHERE high_unresolved   AND escalation_status = 'Escalated')            AS escalated_high_priority_unresolved,
       COUNT(*) FILTER (WHERE critical          AND escalation_status = 'Escalated')            AS escalated_critical,
       COUNT(*) FILTER (WHERE (repeated_contacts::int + high_unresolved::int + critical::int) > 1) AS with_multiple_reasons,
       COUNT(*) FILTER (WHERE (repeated_contacts OR high_unresolved OR critical)
                              <> (escalation_status = 'Escalated'))                             AS rule_mismatches   -- must be 0
FROM routed;
-- Sample: 3 escalated of 5 routed (60.00%; 50.00% of all 6), repeated 1, high+unresolved 2, critical 1, mismatches 0


\echo '=== Exercise 4a: SLA compliance (overall) ==='
-- Eligible = routed tickets that already have a resolution time.
SELECT COUNT(*)                                                         AS eligible_resolved,
       COUNT(*) FILTER (WHERE r.resolution_time_minutes <= s.sla_minutes) AS within_sla,
       ROUND(100.0 * COUNT(*) FILTER (WHERE r.resolution_time_minutes <= s.sla_minutes) / COUNT(*), 2) AS sla_compliance_pct
FROM ticket_resolution r
JOIN sla_policy s ON s.priority = r.priority
WHERE r.resolution_time_minutes IS NOT NULL;
-- Sample: 5 of 5 = 100.00%

\echo '=== Exercise 4b: SLA compliance by priority ==='
SELECT s.priority,
       s.sla_minutes,
       COUNT(r.ticket_id)                                                       AS eligible_resolved,
       COUNT(*) FILTER (WHERE r.resolution_time_minutes <= s.sla_minutes)       AS within_sla,
       ROUND(100.0 * COUNT(*) FILTER (WHERE r.resolution_time_minutes <= s.sla_minutes)
             / NULLIF(COUNT(r.ticket_id), 0), 2)                                AS sla_compliance_pct,
       ROUND(AVG(r.resolution_time_minutes), 1)                                 AS avg_resolution_minutes
FROM sla_policy s
LEFT JOIN ticket_resolution r ON r.priority = s.priority AND r.resolution_time_minutes IS NOT NULL
GROUP BY s.priority, s.sla_minutes, s.sort_order
ORDER BY s.sort_order;

\echo '=== Exercise 4c: SLA compliance by team ==='
SELECT r.assigned_team,
       COUNT(*) AS eligible_resolved,
       ROUND(100.0 * COUNT(*) FILTER (WHERE r.resolution_time_minutes <= s.sla_minutes) / COUNT(*), 2) AS sla_compliance_pct
FROM ticket_resolution r
JOIN sla_policy s ON s.priority = r.priority
WHERE r.resolution_time_minutes IS NOT NULL
GROUP BY r.assigned_team
ORDER BY sla_compliance_pct, r.assigned_team;


\echo '=== Exercise 5a: Users with MORE THAN 3 contacts for the same issue (GROUP BY / HAVING) ==='
-- previous_contacts is cumulative per issue, so the highest value per user + category is the contact count.
SELECT t.user_id,
       t.issue_category,
       COUNT(*)                   AS tickets_raised,
       MAX(h.previous_contacts)   AS contacts_for_issue
FROM support_tickets t
JOIN ticket_history h ON h.ticket_id = t.ticket_id
GROUP BY t.user_id, t.issue_category
HAVING MAX(h.previous_contacts) > 3
ORDER BY contacts_for_issue DESC, tickets_raised DESC, t.user_id
LIMIT 15;
-- Sample: U101 / Payment / 2 tickets / 4 contacts

\echo '=== Exercise 5b: Repeat-contact severity bands with ranking (CTE + window functions + CASE WHEN) ==='
WITH per_issue AS (
    SELECT t.user_id, t.issue_category,
           COUNT(*)                 AS tickets_raised,
           MAX(h.previous_contacts) AS contacts
    FROM support_tickets t
    JOIN ticket_history h ON h.ticket_id = t.ticket_id
    GROUP BY t.user_id, t.issue_category
    HAVING MAX(h.previous_contacts) > 3
),
banded AS (
    SELECT *,
           CASE WHEN contacts >= 6 THEN 'Severe (6+)'
                WHEN contacts >= 5 THEN 'High (5)'
                ELSE 'Elevated (4)' END                                     AS band,
           SUM(1) OVER (PARTITION BY issue_category)                        AS repeat_users_in_category
    FROM per_issue
)
SELECT issue_category, band,
       COUNT(*) AS user_issues,
       MAX(repeat_users_in_category) AS repeat_users_in_category
FROM banded
GROUP BY issue_category, band
ORDER BY issue_category, band;

\echo '=== Exercise 5c: Worst repeat-contact case in each category (window function) ==='
WITH per_issue AS (
    SELECT t.user_id, t.issue_category, COUNT(*) AS tickets_raised, MAX(h.previous_contacts) AS contacts
    FROM support_tickets t JOIN ticket_history h ON h.ticket_id = t.ticket_id
    GROUP BY t.user_id, t.issue_category
    HAVING MAX(h.previous_contacts) > 3
),
ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY issue_category ORDER BY contacts DESC, tickets_raised DESC, user_id) AS rn
    FROM per_issue
)
SELECT issue_category, user_id, contacts, tickets_raised
FROM ranked
WHERE rn = 1
ORDER BY issue_category;


\echo '=== Exercise 6a: Before vs after automation (the brief''s hypothetical figures) ==='
SELECT metric, unit, before_value, after_value,
       ROUND(100.0 * (before_value - after_value) / before_value, 2) AS improvement_pct,
       CASE WHEN after_value < before_value THEN 'Improved' WHEN after_value = before_value THEN 'No change' ELSE 'Worse' END AS result
FROM automation_impact
ORDER BY improvement_pct DESC;
-- Assignment time 86.67%, Manual routing 80.00%, Escalation rate 28.00%, Resolution time 27.78%

\echo '=== Exercise 6b: Reality check - what the engine actually achieved on this dataset ==='
-- Assignment time cannot be measured (no assignment timestamp in the data), so it is not compared.
SELECT 'Manual routing percentage' AS metric, '%' AS unit,
       (SELECT before_value FROM automation_impact WHERE metric = 'Manual routing percentage') AS baseline,
       (SELECT after_value  FROM automation_impact WHERE metric = 'Manual routing percentage') AS target,
       ROUND(100.0 * COUNT(*) FILTER (WHERE disposition IN ('MANUAL_REVIEW', 'DUPLICATE_ID')) / COUNT(*), 2) AS measured
FROM routing_decisions
UNION ALL
SELECT 'Average resolution time', 'minutes',
       (SELECT before_value FROM automation_impact WHERE metric = 'Average resolution time'),
       (SELECT after_value  FROM automation_impact WHERE metric = 'Average resolution time'),
       ROUND(AVG(resolution_time_minutes), 2)
FROM ticket_resolution
UNION ALL
SELECT 'Tickets requiring escalation', '%',
       (SELECT before_value FROM automation_impact WHERE metric = 'Tickets requiring escalation'),
       (SELECT after_value  FROM automation_impact WHERE metric = 'Tickets requiring escalation'),
       ROUND(100.0 * COUNT(*) FILTER (WHERE escalation_status = 'Escalated') / COUNT(*), 2)
FROM ticket_resolution;
