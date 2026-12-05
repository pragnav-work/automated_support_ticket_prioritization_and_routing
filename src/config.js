// config.js - loads config/policy.json once; every module reads policy from here
const policy = require("../config/policy.json");
module.exports = policy;
