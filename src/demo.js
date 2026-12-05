// demo.js - prints the decision for every ticket in a JSON file (default: data/tickets.json)
const path = require("path");
const { readTicketsFile } = require("./extract");
const { processBatch } = require("./engine");

const file = process.argv[2] || path.join(__dirname, "..", "data", "tickets.json");
const { tickets, error } = readTicketsFile(file);
if (error) {
  console.error(`Could not load ${file}: ${error}`);
  process.exit(1);
}

for (const r of processBatch(tickets)) {
  const reasons = r.escalation.reasons.map(x => `${x.code}->${x.escalateTo}`).join(", ") || "none";
  console.log(`${r.ticketId ?? "(no id)"}  ${r.disposition}`);
  if (r.disposition === "ROUTED") {
    console.log(`   priority=${r.priority} (${r.priorityRule})  sla=${r.sla}min  team=${r.assignedTeam}`);
    console.log(`   escalation: ${reasons}`);
  } else if (r.disposition === "LINKED_TO_EXISTING") {
    console.log(`   linked to open ticket ${r.linkedTicketId}`);
  } else if (r.manualReviewReasons.length) {
    console.log(`   manual review: ${r.manualReviewReasons.join(", ")}`);
  }
}
