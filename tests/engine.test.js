const path = require("path");
const { extractTicket, readTicketsFile } = require("../src/extract");
const { validateTicket } = require("../src/validate");
const { assignPriority } = require("../src/priority");
const { assignSupportTeam } = require("../src/team");
const { calculateSLA } = require("../src/sla");
const { checkEscalation } = require("../src/escalation");
const { processTicket, processBatch, routeSummary } = require("../src/engine");
const utils = require("../src/ticketUtils");
const { runAll } = require("./runScenarios");

const sample = readTicketsFile(path.join(__dirname, "..", "data", "tickets.json")).tickets;

describe("Module 1 - extractTicket / readTicketsFile", () => {
  test("flattens the nested example from the brief", () => {
    const flat = extractTicket(sample[0]);
    expect(flat).toMatchObject({ ticketId: "T101", userId: "U101", userType: "Driver", category: "Payment", amount: 3500, previousContacts: 4, unresolvedHours: 3, status: "Open" });
  });
  test.each([[null], [undefined], ["text"], [42], [[]], [{}]])("never throws on %p", input => {
    expect(() => extractTicket(input)).not.toThrow();
    expect(extractTicket(input).ticketId).toBeNull();
  });
  test("a missing file or bad JSON returns an error instead of crashing", () => {
    expect(readTicketsFile("/no/such/file.json").error).toMatch(/cannot read/);
    expect(readTicketsFile(__filename).error).toMatch(/invalid JSON/);
  });
});

describe("Module 2 - policy functions", () => {
  test("assignPriority: the exercise example", () => {
    expect(assignPriority({ category: "Payment", amount: 3500, userType: "Driver" })).toBe("High");
  });
  test("routeSummary matches the exercise's expected output", () => {
    expect(routeSummary({ category: "Payment", amount: 3500, userType: "Driver" }))
      .toEqual({ priority: "High", sla: 120, assignedTeam: "Payments Support" });
  });
  test("Safety beats a high payment amount", () => {
    expect(assignPriority({ category: "Safety", amount: 9999 })).toBe("Critical");
  });
  test("assignPriority returns null for unknown categories", () => {
    expect(assignPriority({ category: "Billing" })).toBeNull();
  });
  test.each([["Safety", "Safety Operations"], ["Payment", "Payments Support"], ["Account", "Account Support"], ["Trip", "Trip Support"], ["Technical", "Technical Support"], ["Other", null]])
    ("assignSupportTeam %s", (category, team) => expect(assignSupportTeam({ category })).toBe(team));
  test.each([["Critical", 15], ["High", 120], ["Medium", 480], ["Low", 1440], ["Urgent", null], [null, null]])
    ("calculateSLA %s", (priority, minutes) => expect(calculateSLA(priority)).toBe(minutes));
  test("validateTicket reports every problem, not just the first", () => {
    const { valid, errors } = validateTicket(extractTicket({ issue: { amount: -5 } }));
    expect(valid).toBe(false);
    expect(errors.map(e => e.code)).toEqual(expect.arrayContaining(["MISSING_TICKET_ID", "MISSING_USER_ID", "MISSING_CATEGORY", "NEGATIVE_AMOUNT"]));
  });
  test("history is optional but must be a non-negative number when given", () => {
    const ok = validateTicket(extractTicket({ ticket_id: "X", user: { user_id: "U", user_type: "Rider" }, issue: { category: "Technical" }, status: "Open" }));
    expect(ok.valid).toBe(true);
    expect(ok.warnings.length).toBe(1);
    const bad = validateTicket(extractTicket({ ticket_id: "X", user: { user_id: "U", user_type: "Rider" }, issue: { category: "Technical" }, history: { previous_contacts: -1 }, status: "Open" }));
    expect(bad.errors.map(e => e.code)).toContain("INVALID_HISTORY");
  });
});

describe("Policy 3 - checkEscalation", () => {
  test("no conditions -> not escalated", () => {
    expect(checkEscalation({ priority: "Medium", previousContacts: 3, unresolvedHours: 99 }).required).toBe(false);
  });
  test("the brief's example: High + 4 contacts + 3h gives BOTH reasons, Resolution Specialist first", () => {
    const e = checkEscalation({ priority: "High", previousContacts: 4, unresolvedHours: 3 });
    expect(e.reasons.map(r => r.code)).toEqual(["REPEATED_CONTACTS", "HIGH_PRIORITY_UNRESOLVED"]);
    expect(e.escalateTo).toEqual(["Resolution Specialist", "Senior Support"]);
  });
  test("Critical escalations are immediate and listed first", () => {
    const e = checkEscalation({ priority: "Critical", previousContacts: 5, unresolvedHours: 4 });
    expect(e.reasons[0]).toMatchObject({ code: "CRITICAL_PRIORITY", immediate: true });
    expect(e.reasons).toHaveLength(2); // Critical is not "High", so the 2-hour rule does not also fire
  });
  test("missing history counts as 0", () => {
    expect(checkEscalation({ priority: "High" }).required).toBe(false);
  });
});

describe("Policy engine - the brief's data tables", () => {
  test("reproduces Table 3 (ticket resolution) for T101-T105", () => {
    const table3 = {
      T101: ["Payments Support", "High", true],
      T102: ["Trip Support", "Medium", false],
      T103: ["Safety Operations", "Critical", true],
      T104: ["Technical Support", "Low", false],
      T105: ["Account Support", "High", true]
    };
    const results = processBatch(sample);
    for (const [id, [team, priority, escalated]] of Object.entries(table3)) {
      const r = results.find(x => x.ticketId === id);
      expect([r.assignedTeam, r.priority, r.escalation.required]).toEqual([team, priority, escalated]);
    }
  });
  test("T106 is a duplicate open ticket of T101 - it is linked, which is why Table 3 has no row for it", () => {
    const t106 = processBatch(sample).find(x => x.ticketId === "T106");
    expect(t106).toMatchObject({ disposition: "LINKED_TO_EXISTING", linkedTicketId: "T101", priority: null });
  });
  test("Module 3: the T201 conflict keeps Safety Operations as owner and records both reasons", () => {
    const r = processTicket({ ticket_id: "T201", user: { user_id: "U201", user_type: "Driver" }, issue: { category: "Safety", amount: 5000 }, history: { previous_contacts: 5, unresolved_hours: 4 }, status: "Open" });
    expect(r.assignedTeam).toBe("Safety Operations");
    expect(r.priority).toBe("Critical");
    expect(r.escalation.reasons.map(x => x.code)).toEqual(["CRITICAL_PRIORITY", "REPEATED_CONTACTS"]);
  });
});

describe("processBatch behaviour", () => {
  test("results come back in input order even though decisions are made oldest-first", () => {
    const mk = (id, at) => ({ ticket_id: id, user: { user_id: "U1", user_type: "Rider" }, issue: { category: "Technical" }, status: "Open", created_at: at });
    const out = processBatch([mk("NEW", "2026-11-21T10:00:00"), mk("OLD", "2026-11-20T10:00:00")]);
    expect(out.map(r => r.ticketId)).toEqual(["NEW", "OLD"]);
    expect(out[0]).toMatchObject({ disposition: "LINKED_TO_EXISTING", linkedTicketId: "OLD" }); // the older ticket stays the master
  });
  test("existing open tickets from outside the batch are honoured", () => {
    const r = processBatch([sample[1]], { existingOpen: [{ ticket_id: "T000", user_id: "U102", category: "Trip" }] });
    expect(r[0].disposition).toBe("LINKED_TO_EXISTING");
  });
  test("non-array input returns an empty list", () => {
    expect(processBatch(null)).toEqual([]);
  });
  test("a ticket never links to itself", () => {
    const r = processTicket(sample[0], { existingOpen: [{ ticket_id: "T101", user_id: "U101", category: "Payment" }] });
    expect(r.disposition).toBe("ROUTED");
  });
});

describe("Module 2 - additional coding challenges", () => {
  test("1. critical tickets", () => expect(utils.findCriticalTickets(sample).map(r => r.ticketId)).toEqual(["T103"]));
  test("2. more than three previous contacts", () => expect(utils.findTicketsWithRepeatContacts(sample).map(t => t.ticket_id)).toEqual(["T101", "T106"]));
  test("3. group by team", () => expect(utils.groupByAssignedTeam(sample)).toEqual({
    "Payments Support": ["T101"], "Trip Support": ["T102"], "Safety Operations": ["T103"], "Technical Support": ["T104"], "Account Support": ["T105"]
  }));
  test("4. open tickets by priority", () => expect(utils.countOpenByPriority(sample)).toEqual({ Critical: 1, High: 2, Medium: 1, Low: 1 }));
  test("5. missing mandatory fields", () => {
    const found = utils.findTicketsMissingMandatoryFields([sample[0], { ticket_id: "X", issue: {} }]);
    expect(found).toHaveLength(1);
    expect(found[0].ticketId).toBe("X");
    expect(found[0].missing).toContain("issue.category");
  });
  test("6. duplicate ids are reported and removable", () => {
    const list = [sample[0], sample[1], { ...sample[0] }];
    expect(utils.findDuplicateTicketIds(list)).toEqual([{ ticketId: "T101", count: 2, indexes: [0, 2] }]);
    expect(utils.removeDuplicateTicketIds(list)).toHaveLength(2);
  });
  test("7. sort by priority then oldest first", () => {
    const sorted = utils.sortTickets(processBatch(sample).filter(r => r.disposition === "ROUTED"));
    expect(sorted.map(r => r.ticketId)).toEqual(["T103", "T101", "T105", "T102", "T104"]);
  });
});

describe("Scenario files TC01-TC15 (tests/inputs vs tests/expected)", () => {
  test.each(runAll().map(r => [r.id + " " + r.name, r]))("%s", (_label, r) => {
    expect(r.failures).toEqual([]);
  });
});
