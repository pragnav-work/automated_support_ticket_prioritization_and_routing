// ticketUtils.js - Module 2 "Additional Coding Challenges".
// Small reusable functions built on the engine, so conditions are never repeated.
const policy = require("./config");
const { processBatch } = require("./engine");
const { extractTicket } = require("./extract");
const { validateTicket } = require("./validate");

const rank = priority => policy.priorityRank[priority] ?? 99;

// Challenge 1: all Critical tickets
function findCriticalTickets(tickets) {
  return processBatch(tickets).filter(r => r.priority === "Critical");
}

// Challenge 2: tickets with more than N previous contacts (default: policy limit of 3)
function findTicketsWithRepeatContacts(tickets, limit = policy.thresholds.repeatContactLimit) {
  return tickets.filter(t => (t?.history?.previous_contacts ?? 0) > limit);
}

// Challenge 3: group by assigned team -> { "Payments Support": ["T101", ...] }
function groupByAssignedTeam(tickets) {
  const groups = {};
  for (const r of processBatch(tickets)) {
    if (r.disposition !== "ROUTED") continue;
    (groups[r.assignedTeam] ??= []).push(r.ticketId);
  }
  return groups;
}

// Challenge 4: number of open (routed) tickets by priority
function countOpenByPriority(tickets) {
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of processBatch(tickets)) {
    if (r.disposition === "ROUTED") counts[r.priority] += 1;
  }
  return counts;
}

// Challenge 5: tickets with missing / invalid mandatory fields
function findTicketsMissingMandatoryFields(tickets) {
  const found = [];
  tickets.forEach((raw, index) => {
    const { valid, errors } = validateTicket(extractTicket(raw));
    if (!valid) found.push({ index, ticketId: raw?.ticket_id ?? null, missing: errors.map(e => e.field), codes: errors.map(e => e.code) });
  });
  return found;
}

// Challenge 6: duplicate ticket IDs -> report them, and a de-duplicated list (first one wins)
function findDuplicateTicketIds(tickets) {
  const seen = new Map();
  tickets.forEach((t, index) => {
    const id = t?.ticket_id;
    if (id == null) return;
    if (!seen.has(id)) seen.set(id, []);
    seen.get(id).push(index);
  });
  return [...seen.entries()]
    .filter(([, indexes]) => indexes.length > 1)
    .map(([ticketId, indexes]) => ({ ticketId, count: indexes.length, indexes }));
}

function removeDuplicateTicketIds(tickets) {
  const seen = new Set();
  return tickets.filter(t => {
    const id = t?.ticket_id;
    if (id == null) return true; // keep: validation will send it to manual review
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

// Challenge 7: sort by priority (Critical first), then oldest first
function sortTickets(results) {
  return [...results].sort((a, b) =>
    rank(a.priority) - rank(b.priority) ||
    (a.createdAt ?? "9999").localeCompare(b.createdAt ?? "9999")
  );
}

module.exports = {
  findCriticalTickets,
  findTicketsWithRepeatContacts,
  groupByAssignedTeam,
  countOpenByPriority,
  findTicketsMissingMandatoryFields,
  findDuplicateTicketIds,
  removeDuplicateTicketIds,
  sortTickets
};
