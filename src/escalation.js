// escalation.js - checkEscalation(): Policy 3
// Several escalation conditions can be true at the same time. Every one is recorded.
// Escalation is ADDITIVE: it never changes the priority or the primary owning team.
//
// Order of reasons: immediate first, then Resolution Specialist, then Senior Support.
// escalateTo[0] is therefore the first team that should act.
const policy = require("./config");
const { highPriorityUnresolvedHours, repeatContactLimit } = policy.thresholds;
const targets = policy.escalationTargets;

// ctx = { priority, previousContacts, unresolvedHours } (missing numbers count as 0)
function checkEscalation(ctx) {
  const contacts = ctx.previousContacts ?? 0;
  const hours = ctx.unresolvedHours ?? 0;
  const reasons = [];

  if (ctx.priority === "Critical") {
    reasons.push({
      code: "CRITICAL_PRIORITY",
      escalateTo: targets.criticalPriority,
      immediate: true,
      detail: "Critical priority requires immediate escalation"
    });
  }
  if (contacts > repeatContactLimit) {
    reasons.push({
      code: "REPEATED_CONTACTS",
      escalateTo: targets.repeatedContacts,
      immediate: false,
      detail: `${contacts} previous contacts (limit ${repeatContactLimit})`
    });
  }
  if (ctx.priority === "High" && hours > highPriorityUnresolvedHours) {
    reasons.push({
      code: "HIGH_PRIORITY_UNRESOLVED",
      escalateTo: targets.highPriorityUnresolved,
      immediate: false,
      detail: `High priority unresolved for ${hours}h (limit ${highPriorityUnresolvedHours}h)`
    });
  }

  reasons.sort((a, b) => Number(b.immediate) - Number(a.immediate)); // stable: immediate first
  return {
    required: reasons.length > 0,
    immediate: reasons.some(r => r.immediate),
    reasons,
    escalateTo: [...new Set(reasons.map(r => r.escalateTo))]
  };
}

module.exports = { checkEscalation };
