# Impact Analysis - before vs after automation

> The "before" and "after" figures are the **hypothetical** values given in the brief, not real Uber data. The "measured" figures come from the 300-ticket **simulated** dataset in `sql/seed_large.sql`, so they show the method, not a real-world result.
> Reproduce with `sql/analysis.sql` (Exercises 6a and 6b).

## 1. Improvement on the brief's figures
Improvement % = (before - after) / before x 100 (all four metrics are "lower is better").

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Average assignment time | 15 min | 2 min | **86.67%** |
| Manual routing percentage | 100% | 20% | **80.00%** |
| Tickets requiring escalation | 25% | 18% | **28.00%** |
| Average resolution time | 180 min | 130 min | **27.78%** |

**Has the automation delivered the intended benefit? On these figures, yes.** Assignment is almost instant and four in five tickets no longer need a person to route them. Resolution time falls by about a quarter, which is smaller than the assignment gain: routing is only one part of resolution, and the rest still depends on the support teams.

Two cautions:
* A *lower escalation rate* is not automatically good. It is only a benefit if cases that needed escalation are still escalated. Critical tickets always escalate by rule, so the drop must come from fewer unnecessary escalations.
* The 20% still handled manually should be explained (manual review, duplicates, new categories), not just accepted.

## 2. Reality check on the simulated dataset (Exercise 6b)
| Metric | Baseline | Target | Measured | Comment |
|--------|----------|--------|----------|---------|
| Manual routing % | 100 | 20 | **2.67** | 8 of 300 tickets went to manual review (deliberately bad data). Better than target, but the data is cleaner than real intake would be. |
| Tickets escalated % (of routed) | 25 | 18 | **27.38** | **Worse than target and above baseline.** 72 of 263 routed tickets escalate: 42 on repeated contacts, 22 high-priority unresolved, 18 Critical (10 tickets have more than one reason). |
| Average resolution time | 180 | 130 | 432.37 | **Not comparable.** It is an average across all priorities, and Low tickets have a 24-hour SLA. Compare SLA compliance per priority instead. |
| Average assignment time | 15 | 2 | not measurable | The data has no assignment timestamp. |

The escalation result is a useful finding: with these rules, 18% only holds if far fewer tickets exceed three previous contacts than in the simulated data (18% of tickets there have four or more). Before promising the 18% target, check the real contact distribution, or review whether the contact threshold is right.

## 3. SLA performance (Exercise 4, simulated data)
| Priority | SLA | Resolved | Within SLA | Compliance |
|----------|-----|----------|-----------|-----------|
| Critical | 15 min | 15 | 14 | 93.33% |
| High | 120 min | 31 | 23 | 74.19% |
| Medium | 480 min | 130 | 110 | 84.62% |
| Low | 1440 min | 45 | 42 | 93.33% |
| **All** | | **221** | **189** | **85.52%** |

High priority is the weakest tier, and Account Support is the weakest team (77.78%). Routing speed alone does not fix this: the next lever is capacity or staffing for High tickets, and clearer ownership once a ticket is escalated.

## 4. Recommendation
Adopt the engine, track four numbers weekly (manual-review %, escalation %, SLA compliance by priority, repeat-contact users), and replace the hypothetical baselines with measured ones after two weeks of live data.
