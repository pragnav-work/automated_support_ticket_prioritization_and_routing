# Defects, risks and fixes

## Functional defects found by the tests
**None.** All 15 scenario files (TC01-TC15) and all 59 Jest tests passed on their first run. No defect has been invented for this log. When you extend the project, record real ones here in this format:

| ID | Found by | Symptom | Root cause | Fix | Re-test |
|----|----------|---------|-----------|-----|---------|

## Defects prevented by design (known traps, each guarded and tested)
| Risk | Where | Guard |
|------|-------|-------|
| `pg` returns `NUMERIC` as **text** ("3500.00"), so `"3500.00" > 2000` would be a string comparison | `runEngine.js` | `toNumber()` on amount and unresolved_hours before the engine sees them; validation also rejects text amounts |
| `pg` returns `TIMESTAMP` as a JS `Date`; `extractTicket` only accepts strings, so `createdAt` would silently become null and duplicate detection would pick the wrong "older" ticket | `runEngine.js` | `to_char(created_at, ...)` in the query |
| `null` is not `undefined`: `?.` handles missing parents but `previous_contacts: null` must also be treated as missing | `extract.js` | `passThrough()` maps both to `null`; escalation uses `?? 0` |
| `Number(null)` and `Number("")` are 0, which would pass a "positive amount" check | `validate.js` | strict `typeof === "number"` check |
| Re-running the engine must not wipe real resolution times | `runEngine.js` | upsert updates team/priority/escalation only |

## Mutation check (tests must fail when the rules are broken)
Deliberate bugs were introduced one at a time, the suite run, then the code restored:

| Mutation | Result |
|----------|--------|
| Payment rule `> 2000` changed to `>= 2000` | Caught - TC11 failed |
| Repeat-contact rule `> 3` changed to `>= 3` | Caught - TC04 and a unit test failed |
| Duplicate-open check ignores category | Caught - TC13 failed |
| Removed the "immediate escalations first" sort in `escalation.js` | **Not caught.** Equivalent mutant: `CRITICAL_PRIORITY` is already pushed first, so the sort only protects against a future reorder of the rules. Kept deliberately as a safety net. |

## Known limitations
* Duplicate detection links by user + category only; it does not look at description text.
* The engine does not update the *existing* ticket's contact count when it links a duplicate.
* `runEngine.js` leaves a stale `ticket_resolution` row if a ticket that already has a resolution time later stops being routable.
* Escalation targets for Critical (A4) are an assumption; confirm with the operations team.
