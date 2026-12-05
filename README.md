# Automated Support Ticket Prioritisation & Routing Engine

Complete model solution for *Project 2* (Uber Community Operations, Automation Analyst). A simulated training case - not Uber's real policy. Tested on Node.js 22 and PostgreSQL 16.

## Setup

    npm install
    createdb ticket_routing

Set `PGPASSWORD` (and `PGUSER` / `PGHOST` if needed) in your terminal before running the database scripts.

## Run

    node src/demo.js                    # route the 6 sample tickets and print decisions
    node src/demo.js data/tickets_large.json
    npx jest                            # 59 tests (unit + 15 scenario files)
    node tests/runScenarios.js          # scenario table, writes tests/results/scenario-results.md

    # SQL on the brief's 6 sample tickets
    psql -d ticket_routing -f sql/schema.sql -f sql/seed_sample.sql -f sql/analysis.sql
    # SQL on the 300-ticket dataset
    psql -d ticket_routing -f sql/schema.sql -f sql/seed_large.sql -f sql/analysis.sql

    # Full pipeline: JSON -> PostgreSQL -> engine -> decisions written back
    psql -d ticket_routing -f sql/schema.sql
    node src/loadTickets.js             # loads data/tickets_large.json
    node src/runEngine.js
    psql -d ticket_routing -f sql/analysis.sql

    node scripts/generateDataset.js     # regenerates data/tickets_large.json and both seed files (deterministic)

## Layout

    config/policy.json     thresholds, SLA, team map, escalation targets (change policy here)
    src/extract.js         Module 1  JSON reading and flattening, null-safe
    src/validate.js        validateTicket()
    src/priority.js        assignPriority()      Policy 1
    src/team.js            assignSupportTeam()   Policy 2
    src/escalation.js      checkEscalation()     Policy 3
    src/sla.js             calculateSLA()        Policy 4
    src/engine.js          processTicket(), processBatch()   Modules 2 + 3
    src/ticketUtils.js     the 8 additional coding challenges
    src/db.js, loadTickets.js, runEngine.js   PostgreSQL integration
    sql/                   schema, seeds, analysis.sql (Exercises 1-6)
    tests/                 inputs/ expected/ results/ + runScenarios.js + engine.test.js
    docs/                  requirements, defects log, impact analysis, presentation, git workflow

## Deliverables map

| # | Deliverable | Where |
|---|-------------|-------|
| 1 | Business Requirement Document | `docs/BUSINESS_REQUIREMENTS.md` |
| 2 | JSON input dataset | `data/tickets.json`, `data/tickets_large.json` |
| 3 | JavaScript automation | `src/` |
| 4 | SQL scripts | `sql/` |
| 5 | Test cases (inputs, expected, results, defects) | `tests/`, `docs/DEFECTS_LOG.md` |
| 6 | Git repository | `.git` (see `docs/GIT_WORKFLOW.md`) |
| 7 | Impact analysis | `docs/IMPACT_ANALYSIS.md` |
| 8 | Presentation | `docs/PRESENTATION.md` |

## Notes
* Where the brief is silent, assumptions A1-A9 are listed in `docs/BUSINESS_REQUIREMENTS.md`.
* The 300-ticket dataset and its resolution times are simulated (seeded random numbers). Only T101-T106 come from the brief.
* For learners: hand out only the brief, `data/tickets.json` and `sql/schema.sql`. Everything else is a model answer.
