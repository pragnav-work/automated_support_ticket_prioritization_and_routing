// runScenarios.js - runs every tests/inputs/TCxx.json through the engine and compares the result
// with tests/expected/TCxx.json. Only the fields listed in the expected file are compared.
//   node tests/runScenarios.js          prints the table and writes tests/results/scenario-results.md
const fs = require("fs");
const path = require("path");
const { processBatch } = require("../src/engine");

const INPUTS = path.join(__dirname, "inputs");
const EXPECTED = path.join(__dirname, "expected");

// Turns an engine result into the same shape the expected files use
function summarise(r) {
  return {
    disposition: r.disposition,
    priority: r.priority,
    sla: r.sla,
    assignedTeam: r.assignedTeam,
    escalationCodes: r.escalation.reasons.map(x => x.code),
    escalateTo: r.escalation.escalateTo,
    immediate: r.escalation.immediate,
    manualReviewReasons: r.manualReviewReasons,
    linkedTicketId: r.linkedTicketId
  };
}

function runScenario(id) {
  const input = JSON.parse(fs.readFileSync(path.join(INPUTS, `${id}.json`), "utf8"));
  const { name, expected } = JSON.parse(fs.readFileSync(path.join(EXPECTED, `${id}.json`), "utf8"));
  const actual = processBatch(input).map(summarise);
  const failures = [];

  if (actual.length !== expected.length) {
    failures.push(`expected ${expected.length} results, got ${actual.length}`);
  }
  expected.forEach((exp, i) => {
    for (const [key, want] of Object.entries(exp)) {
      const got = actual[i]?.[key];
      if (JSON.stringify(got) !== JSON.stringify(want)) {
        failures.push(`ticket #${i + 1} ${key}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
      }
    }
  });
  return { id, name, passed: failures.length === 0, failures };
}

function runAll() {
  const ids = fs.readdirSync(INPUTS).filter(f => f.endsWith(".json")).map(f => f.replace(".json", "")).sort();
  return ids.map(runScenario);
}

module.exports = { runAll, runScenario, summarise };

if (require.main === module) {
  const results = runAll();
  const lines = ["# Scenario test results", "", "| ID | Scenario | Result |", "|----|----------|--------|"];
  for (const r of results) {
    console.log(`${r.passed ? "PASS" : "FAIL"}  ${r.id}  ${r.name}`);
    r.failures.forEach(f => console.log(`        ${f}`));
    lines.push(`| ${r.id} | ${r.name} | ${r.passed ? "PASS" : "FAIL: " + r.failures.join("; ")} |`);
  }
  const passed = results.filter(r => r.passed).length;
  console.log(`\n${passed}/${results.length} scenarios passed`);
  lines.push("", `**${passed}/${results.length} scenarios passed**`, "");
  fs.writeFileSync(path.join(__dirname, "results", "scenario-results.md"), lines.join("\n"));
  process.exit(passed === results.length ? 0 : 1);
}
