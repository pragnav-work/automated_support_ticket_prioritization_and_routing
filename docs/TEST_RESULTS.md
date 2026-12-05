# Test execution results

Run on Node.js 22 + Jest 30 and PostgreSQL 16. Re-run with `npx jest` and `node tests/runScenarios.js`.

| Suite | Result |
|-------|--------|
| Jest (unit, challenges, policy examples, scenarios) | 59 passed, 0 failed |
| Scenario files TC01-TC15 | 15/15 passed (`tests/results/scenario-results.md`) |
| SQL on sample seed | Ex.1 and Ex.2 match the brief's expected output exactly (`tests/results/sql-sample-output.txt`) |
| SQL on 300-ticket seed | runs clean; escalation rule cross-check mismatches = 0 (`tests/results/sql-large-output.txt`) |
| DB pipeline (`loadTickets` + `runEngine`) vs seed | 300 decisions and 263 resolution rows identical to the seed file |

Full Jest output: `tests/results/jest-output.txt`. Defect handling and the mutation check: `docs/DEFECTS_LOG.md`.
