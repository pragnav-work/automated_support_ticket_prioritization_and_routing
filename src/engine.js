// engine.js - processTicket() runs the whole workflow; processBatch() handles a list.
//
// Workflow order (first stop wins):
//   1. extract + validate      -> MANUAL_REVIEW if mandatory information is missing/invalid
//   2. not Open                -> SKIPPED_NOT_OPEN
//   3. duplicate open ticket   -> LINKED_TO_EXISTING (no new ticket is created)
//   4. priority, team, SLA, escalation -> ROUTED
const policy = require("./config");
const { extractTicket } = require("./extract");
const { validateTicket } = require("./validate");
const { explainPriority } = require("./priority");
const { assignSupportTeam } = require("./team");
const { calculateSLA } = require("./sla");
const { checkEscalation } = require("./escalation");

const sameText = (a, b) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

// existingOpen: [{ ticket_id, user_id, category }] - tickets that are already open.
// Same user + same category = same issue (see assumption A6).
function findDuplicateOpenTicket(flat, existingOpen) {
  return existingOpen.find(o =>
    o.ticket_id !== flat.ticketId &&
    sameText(o.user_id, flat.userId) &&
    sameText(o.category, flat.category)
  ) ?? null;
}

function emptyResult(flat, disposition) {
  return {
    ticketId: flat.ticketId,
    disposition,
    priority: null,
    priorityRule: null,
    sla: null,
    assignedTeam: null,
    escalation: { required: false, immediate: false, reasons: [], escalateTo: [] },
    linkedTicketId: null,
    manualReviewReasons: [],
    errors: [],
    warnings: [],
    createdAt: flat.createdAt,
    category: flat.category,
    userId: flat.userId,
    previousContacts: flat.previousContacts ?? 0
  };
}

function processTicket(raw, context = {}) {
  const existingOpen = context.existingOpen ?? [];
  let flat;
  try {
    flat = extractTicket(raw);
  } catch (e) {
    flat = extractTicket(null); // defensive: a bad record must never stop the run
  }

  const check = validateTicket(flat);
  if (!check.valid) {
    const result = emptyResult(flat, "MANUAL_REVIEW");
    result.assignedTeam = policy.manualReviewTeam;
    result.manualReviewReasons = check.errors.map(e => e.code);
    result.errors = check.errors;
    result.warnings = check.warnings;
    return result;
  }

  if (flat.status !== policy.openStatus) {
    const result = emptyResult(flat, "SKIPPED_NOT_OPEN");
    result.warnings = check.warnings;
    return result;
  }

  const duplicate = findDuplicateOpenTicket(flat, existingOpen);
  if (duplicate) {
    const result = emptyResult(flat, "LINKED_TO_EXISTING");
    result.linkedTicketId = duplicate.ticket_id;
    result.warnings = check.warnings;
    return result;
  }

  const { priority, rule } = explainPriority(flat);
  const result = emptyResult(flat, "ROUTED");
  result.priority = priority;
  result.priorityRule = rule;
  result.assignedTeam = assignSupportTeam(flat);
  result.sla = calculateSLA(priority);
  result.escalation = checkEscalation({
    priority,
    previousContacts: flat.previousContacts,
    unresolvedHours: flat.unresolvedHours
  });
  result.warnings = check.warnings;
  return result;
}

// Short form used in the exercise: { priority, sla, assignedTeam }
function routeSummary(flatTicket) {
  const { priority } = explainPriority(flatTicket);
  return { priority, sla: calculateSLA(priority), assignedTeam: assignSupportTeam(flatTicket) };
}

// Processes a list of raw tickets. Results come back in INPUT order.
//  - a repeated ticket_id is flagged DUPLICATE_ID (first one wins)
//  - tickets are decided oldest-first so the older ticket is the one that stays "the" open ticket
function processBatch(rawTickets, options = {}) {
  const list = Array.isArray(rawTickets) ? rawTickets : [];
  const existingOpen = [...(options.existingOpen ?? [])];
  const seenIds = new Set();
  const results = new Array(list.length);

  const items = list.map((raw, index) => {
    const flat = extractTicket(raw);
    const isDuplicateId = flat.ticketId !== null && seenIds.has(flat.ticketId);
    if (flat.ticketId !== null) seenIds.add(flat.ticketId);
    return { raw, index, flat, isDuplicateId };
  });

  const chronological = [...items].sort((a, b) => {
    const ta = a.flat.createdAt ?? "9999";
    const tb = b.flat.createdAt ?? "9999";
    return ta < tb ? -1 : ta > tb ? 1 : a.index - b.index;
  });

  for (const item of chronological) {
    if (item.isDuplicateId) {
      const r = emptyResult(item.flat, "DUPLICATE_ID");
      r.assignedTeam = policy.manualReviewTeam;
      r.manualReviewReasons = ["DUPLICATE_TICKET_ID"];
      r.errors = [{ code: "DUPLICATE_TICKET_ID", field: "ticket_id", message: `ticket_id ${item.flat.ticketId} appears more than once` }];
      results[item.index] = r;
      continue;
    }
    const r = processTicket(item.raw, { existingOpen });
    results[item.index] = r;
    if (r.disposition === "ROUTED") {
      existingOpen.push({ ticket_id: r.ticketId, user_id: r.userId, category: r.category });
    }
  }
  return results;
}

module.exports = { processTicket, processBatch, routeSummary, findDuplicateOpenTicket };
