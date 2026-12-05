// team.js - assignSupportTeam(): Policy 2
const policy = require("./config");

function assignSupportTeam(ticket) {
  return policy.teamByCategory[ticket.category] ?? null;
}

module.exports = { assignSupportTeam };
