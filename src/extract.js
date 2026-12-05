// extract.js - Module 1: JSON data processing
// Turns the nested incoming JSON into one flat, predictable object.
// Never throws: missing / null / wrong-typed parts simply come back as null.
const fs = require("fs");
const policy = require("./config");

function cleanString(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

// "payment" -> "Payment". Unknown values are returned trimmed so validation can report them.
function canonical(value, allowed) {
  const text = cleanString(value);
  if (text === null) return null;
  const match = allowed.find(item => item.toLowerCase() === text.toLowerCase());
  return match ?? text;
}

function passThrough(value) {
  return value === undefined ? null : value;
}

function extractTicket(raw) {
  const t = raw && typeof raw === "object" ? raw : {};
  return {
    ticketId: cleanString(t.ticket_id),
    userId: cleanString(t.user?.user_id),
    userType: canonical(t.user?.user_type, policy.userTypes),
    category: canonical(t.issue?.category, policy.categories),
    amount: passThrough(t.issue?.amount),
    description: cleanString(t.issue?.description),
    tripCompleted: typeof t.issue?.trip_completed === "boolean" ? t.issue.trip_completed : null,
    accessBlocked: typeof t.issue?.account_access_blocked === "boolean" ? t.issue.account_access_blocked : null,
    previousContacts: passThrough(t.history?.previous_contacts),
    unresolvedHours: passThrough(t.history?.unresolved_hours),
    previousEscalations: passThrough(t.history?.previous_escalations),
    status: canonical(t.status, policy.knownStatuses),
    createdAt: cleanString(t.created_at)
  };
}

// Reads a JSON file. Returns { tickets, error } - a bad file never crashes the caller.
function readTicketsFile(path) {
  let text;
  try {
    text = fs.readFileSync(path, "utf8");
  } catch (error) {
    return { tickets: [], error: `cannot read file: ${error.message}` };
  }
  try {
    const parsed = JSON.parse(text);
    return { tickets: Array.isArray(parsed) ? parsed : [parsed], error: null };
  } catch (error) {
    return { tickets: [], error: `invalid JSON: ${error.message}` };
  }
}

module.exports = { extractTicket, readTicketsFile };
