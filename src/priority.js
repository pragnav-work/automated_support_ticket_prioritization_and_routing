// priority.js - assignPriority(): Policy 1
// Rules are checked top to bottom and the FIRST match wins, so order = precedence.
const policy = require("./config");
const { highValuePaymentAmount } = policy.thresholds;

// Input is the flat ticket: { category, amount, userType, tripCompleted, accessBlocked }
const PRIORITY_RULES = [
  // Policy 1 - stated rules
  { id: "SAFETY_ISSUE",          priority: "Critical", when: t => t.category === "Safety" },
  { id: "HIGH_VALUE_PAYMENT",    priority: "High",     when: t => t.category === "Payment" && t.amount > highValuePaymentAmount },
  { id: "DRIVER_ACCOUNT_LOCKED", priority: "High",     when: t => t.category === "Account" && t.userType === "Driver" && t.accessBlocked === true },
  { id: "TRIP_COMPLETED",        priority: "Medium",   when: t => t.category === "Trip" && t.tripCompleted === true },
  { id: "GENERAL_APP_ISSUE",     priority: "Low",      when: t => t.category === "Technical" },
  // Documented assumptions - cases Policy 1 does not mention (see docs/BUSINESS_REQUIREMENTS.md)
  { id: "PAYMENT_STANDARD",      priority: "Medium",   when: t => t.category === "Payment" },
  { id: "ACCOUNT_STANDARD",      priority: "Medium",   when: t => t.category === "Account" },
  { id: "TRIP_NOT_COMPLETED",    priority: "Medium",   when: t => t.category === "Trip" }
];

function explainPriority(ticket) {
  const rule = PRIORITY_RULES.find(r => r.when(ticket));
  return rule ? { priority: rule.priority, rule: rule.id } : { priority: null, rule: null };
}

function assignPriority(ticket) {
  return explainPriority(ticket).priority;
}

module.exports = { assignPriority, explainPriority, PRIORITY_RULES };
