# Scenario test results

| ID | Scenario | Result |
|----|----------|--------|
| TC01 | Safety issue -> Critical | PASS |
| TC02 | Payment discrepancy of 3500 -> High | PASS |
| TC03 | General technical issue -> Low | PASS |
| TC04 | More than three previous contacts -> escalation | PASS |
| TC05 | Missing ticket category -> manual review | PASS |
| TC06 | Duplicate ticket ID -> identified | PASS |
| TC07 | Critical issue with multiple escalation conditions -> precedence | PASS |
| TC08 | Unknown issue category -> manual review | PASS |
| TC09 | Zero or negative amount -> validate input | PASS |
| TC10 | Null user information -> handled without failure | PASS |
| TC11 | Boundary: payment of exactly 2000 is NOT high value | PASS |
| TC12 | Boundary: unresolved exactly 2h does not escalate, 2.5h does | PASS |
| TC13 | Duplicate open ticket -> linked, not re-routed | PASS |
| TC14 | Driver account lock-out is High; rider account issue is Medium | PASS |
| TC15 | Messy but valid input (case, spaces) is normalised; closed ticket is skipped | PASS |

**15/15 scenarios passed**
