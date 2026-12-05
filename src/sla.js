// sla.js - calculateSLA(): Policy 4. Returns the expected resolution time in minutes.
const policy = require("./config");

function calculateSLA(priority) {
  return policy.slaMinutes[priority] ?? null;
}

module.exports = { calculateSLA };
