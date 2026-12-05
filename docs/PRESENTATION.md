# Project Presentation - Ticket Prioritisation & Routing Engine
(8 slides, about 8 minutes. Each slide: what to show / what to say.)

**1. The problem** - Show: the five issue types. Say: tickets are routed by hand, so priority, ownership and escalation vary from person to person.

**2. What the engine does** - Show: JSON in -> validate -> priority -> team -> SLA -> escalation -> decision out. Say: same rules for every ticket, with a reason recorded for every decision.

**3. The rules** - Show: the priority precedence table. Say: first match wins, so Safety always beats a big payment amount. Name the three assumptions the brief left open (Medium for ordinary payment/account/trip cases; Critical goes to Senior Support).

**4. Rule conflicts** - Show: ticket T201 (Safety, 5,000, 5 contacts, 4h). Say: Critical priority, Safety Operations stays the owner, and both escalation reasons are recorded separately because escalation adds a handler instead of replacing the owner.

**5. Build** - Show: the modules `extract`, `validate`, `priority`, `team`, `sla`, `escalation`, `engine`. Say: one small function per policy, thresholds in `config/policy.json`, so a policy change is a config change.

**6. Testing** - Show: 15 scenario files + 59 tests all passing, and the mutation table. Say: each deliberate bug was caught except one harmless equivalent. T106 is explained as a duplicate of T101.

**7. SQL results** - Show: priority distribution, escalation %, SLA compliance (85.52%), repeat-contact users. Say: the SQL re-derives escalation from raw tables and agrees with the engine on all 263 routed tickets.

**8. Impact and next steps** - Show: the before/after table (86.67 / 80 / 28 / 27.78 % improvements). Say: on the brief's figures the benefit is delivered, but on the simulated data the escalation rate (27.38%) misses the 18% target - measure real contact data before promising it.

Likely questions: *Why not escalate Critical to Safety Operations?* They already own it. *What if the data is missing?* Manual review with the exact reasons. *How would you change the 2,000 threshold?* Edit `config/policy.json`; TC11 checks the boundary.
