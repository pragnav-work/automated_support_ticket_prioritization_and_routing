# Business Requirement Document - Ticket Prioritisation & Routing Engine

> Simulated training business case. Not Uber's real policy or architecture.

## 1. Problem
Support requests from drivers and riders are reviewed by hand to decide team, urgency, escalation and expected resolution time. This is slow and inconsistent. The engine applies the same written rules to every ticket.

## 2. What the engine decides for each ticket
| Output | Source policy |
|--------|---------------|
| Priority (Critical / High / Medium / Low) | Policy 1 |
| Owning team | Policy 2 |
| Escalation(s) and who they go to | Policy 3 |
| Expected resolution time (SLA) | Policy 4 |
| Disposition: ROUTED, MANUAL_REVIEW, LINKED_TO_EXISTING, SKIPPED_NOT_OPEN, DUPLICATE_ID | Policy 3 + validation |

## 3. Decision logic (in the order the engine runs it)
1. **Validate.** Missing/invalid mandatory data -> `MANUAL_REVIEW`. Stop.
2. **Not Open?** Status other than Open -> `SKIPPED_NOT_OPEN`. Stop.
3. **Duplicate open ticket?** Same user + same category already open -> `LINKED_TO_EXISTING` (no new ticket). Stop.
4. **Priority** - first matching rule wins (top = highest precedence):

| # | Rule | Priority |
|---|------|----------|
| 1 | Category = Safety | Critical |
| 2 | Category = Payment and amount **above** 2,000 | High |
| 3 | Driver, category = Account, access blocked | High |
| 4 | Category = Trip and trip completed | Medium |
| 5 | Category = Technical | Low |
| A1-A3 | Assumptions below | Medium |

5. **Team** - Safety -> Safety Operations; Payment -> Payments Support; Account -> Account Support; Trip -> Trip Support; Technical -> Technical Support.
6. **SLA** - Critical 15 min, High 120 min, Medium 480 min, Low 1440 min.
7. **Escalation** - every condition that applies is recorded (see section 5).

## 4. Mandatory information
`ticket_id`, `user.user_id`, `user.user_type` (Driver/Rider), `issue.category` (one of the five), `status`.
Payment tickets also need `issue.amount` **above 0**; every ticket's amount must be a number and never negative.
History (`previous_contacts`, `unresolved_hours`) is optional - if absent it counts as 0 and a warning is recorded; if present it must be a number of 0 or more.

## 5. Rule conflicts and precedence (Module 3)
| Question | Decision |
|----------|----------|
| Which priority wins when several apply? | The first matching priority rule. Safety always beats a high payment amount. |
| Is a Critical safety ticket routed to Safety Operations or Resolution Specialist? | **Safety Operations stays the primary owner.** Escalation never changes the owner or the priority. |
| Can the escalation team differ from the primary team? | Yes. Escalation is an *additional* handler. |
| Can several escalation conditions apply at once? | Yes. All are recorded as separate reasons. |
| In what order are they listed? | Immediate first, then Resolution Specialist, then Senior Support. `escalateTo[0]` acts first. |

Worked examples (both are unit tests):
* **Payment 3,500, 4 contacts, 3h unresolved** -> Payment, Payments Support, High, 120 min; reasons `REPEATED_CONTACTS` -> Resolution Specialist **and** `HIGH_PRIORITY_UNRESOLVED` -> Senior Support. (The brief's example names only the first; the 2-hour rule also applies, so both are recorded.)
* **T201 Safety, 5,000, 5 contacts, 4h** -> Critical, Safety Operations, 15 min; reasons `CRITICAL_PRIORITY` (immediate, Senior Support) and `REPEATED_CONTACTS` (Resolution Specialist). The 2-hour rule does not fire because the ticket is Critical, not High.

## 6. Assumptions (the brief is silent - all configurable in `config/policy.json` / `src/priority.js`)
| ID | Gap in the brief | Assumption |
|----|------------------|-----------|
| A1 | Payment of 2,000 or less | Medium |
| A2 | Account issue that is not a driver lock-out (any rider, or driver without blocked access) | Medium |
| A3 | Trip issue where the trip is not completed | Medium |
| A4 | Who receives a Critical "immediate escalation" | Senior Support |
| A5 | Fields the rules need but the brief's tables lack | JSON `issue.trip_completed` and `issue.account_access_blocked` (booleans); added as nullable columns in `support_tickets` |
| A6 | What "duplicate open ticket" means | Same `user_id` + same category, ticket already Open and routed. The newer ticket links to the older one. Amount is deliberately ignored (T106 has a different amount from T101 but is the same ongoing issue). |
| A7 | Boundaries | "above 2,000" = `> 2000`; "more than 2 hours" = `> 2`; "more than 3 contacts" = `> 3` |
| A8 | Duplicate ticket **ID** (a data error, different from a duplicate open ticket) | First occurrence is processed; later ones are flagged `DUPLICATE_ID` and sent to manual review |
| A9 | Amount given as text ("3500") | Rejected as `INVALID_AMOUNT` rather than guessed |

## 7. Observations on the brief's sample data
* T106 has **no row** in the brief's Table 3 and appears as "Other / Not Processed" in Exercise 2. The engine explains why: it is a duplicate open ticket of T101 and is linked, not routed.
* The brief's Table 3 is reproduced exactly by the engine for T101-T105 (unit test "reproduces Table 3").
* Table 1 shows `Open` status for tickets that already have resolution times, so `ticket_status` is treated as the status at intake.
