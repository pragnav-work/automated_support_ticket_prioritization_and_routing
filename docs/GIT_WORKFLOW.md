# Git workflow used in this repository

One branch per day of the training plan, merged into `main` with `--no-ff` so the history shows each piece of work.

| Branch | Day | Content |
|--------|-----|---------|
| `feature/json-processing` | 1 | Config, `extract.js`, `validate.js`, sample JSON |
| `feature/policy-engine` | 2 | `priority`, `team`, `sla`, `escalation`, `engine`, `ticketUtils` |
| `feature/rule-conflicts` | 3 | Escalation precedence, duplicates, T201 handling |
| `feature/sql-analysis` | 4 | `schema.sql`, seeds, `analysis.sql`, DB scripts |
| `feature/testing-docs` | 5 | Test suite, scenario files, documentation |

See the history with `git log --graph --oneline --all`.

Everyday commands: `git switch -c feature/x`, `git add -p`, `git commit -m "..."`, `git switch main`, `git merge --no-ff feature/x`.

> Note: this repository's history was assembled from the finished solution, grouped by training day, as a model of the workflow. In your own project, commit as you work - small commits, one idea each.
