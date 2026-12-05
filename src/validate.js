// validate.js - validateTicket(): is the mandatory information present and sensible?
const policy = require("./config");

const isFiniteNumber = v => typeof v === "number" && Number.isFinite(v);
const err = (code, field, message) => ({ code, field, message });

// Takes the flat object from extractTicket(). Returns { valid, errors, warnings }.
function validateTicket(ticket) {
  const errors = [];
  const warnings = [];

  if (!ticket.ticketId) errors.push(err("MISSING_TICKET_ID", "ticket_id", "ticket_id is required"));
  if (!ticket.userId) errors.push(err("MISSING_USER_ID", "user.user_id", "user.user_id is required"));

  if (!ticket.userType) {
    errors.push(err("MISSING_USER_TYPE", "user.user_type", "user.user_type is required"));
  } else if (!policy.userTypes.includes(ticket.userType)) {
    errors.push(err("INVALID_USER_TYPE", "user.user_type", `user_type must be one of ${policy.userTypes.join(", ")}`));
  }

  if (!ticket.category) {
    errors.push(err("MISSING_CATEGORY", "issue.category", "issue.category is required"));
  } else if (!policy.categories.includes(ticket.category)) {
    errors.push(err("UNKNOWN_CATEGORY", "issue.category", `"${ticket.category}" is not a known category`));
  }

  if (!ticket.status) {
    errors.push(err("MISSING_STATUS", "status", "status is required"));
  } else if (!policy.knownStatuses.includes(ticket.status)) {
    errors.push(err("UNKNOWN_STATUS", "status", `"${ticket.status}" is not a known status`));
  }

  // Payment tickets must carry a positive amount; other categories may use 0.
  const isPayment = ticket.category === "Payment";
  if (ticket.amount === null) {
    if (isPayment) errors.push(err("MISSING_AMOUNT", "issue.amount", "a Payment ticket needs issue.amount"));
  } else if (!isFiniteNumber(ticket.amount)) {
    errors.push(err("INVALID_AMOUNT", "issue.amount", "issue.amount must be a number"));
  } else if (ticket.amount < 0) {
    errors.push(err("NEGATIVE_AMOUNT", "issue.amount", "issue.amount cannot be negative"));
  } else if (isPayment && ticket.amount === 0) {
    errors.push(err("ZERO_PAYMENT_AMOUNT", "issue.amount", "a Payment ticket needs an amount above 0"));
  }

  // History is optional (defaults to 0) but, when present, must be a non-negative number.
  for (const [field, value] of [
    ["history.previous_contacts", ticket.previousContacts],
    ["history.unresolved_hours", ticket.unresolvedHours],
    ["history.previous_escalations", ticket.previousEscalations]
  ]) {
    if (value === null) continue;
    if (!isFiniteNumber(value) || value < 0) {
      errors.push(err("INVALID_HISTORY", field, `${field} must be a number of 0 or more`));
    }
  }
  if (ticket.previousContacts === null || ticket.unresolvedHours === null) {
    warnings.push("history missing: previous_contacts / unresolved_hours treated as 0");
  }

  return { valid: errors.length === 0, errors, warnings };
}

module.exports = { validateTicket };
