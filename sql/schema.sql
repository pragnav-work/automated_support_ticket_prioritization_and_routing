-- schema.sql : tables for the Ticket Routing Engine (PostgreSQL 16)
-- Tables 1-3 follow the project brief. Two extras: routing_decisions (what the engine decided)
-- and sla_policy / automation_impact (reference data used by the analysis queries).

DROP TABLE IF EXISTS routing_decisions   CASCADE;
DROP TABLE IF EXISTS ticket_resolution   CASCADE;
DROP TABLE IF EXISTS ticket_history      CASCADE;
DROP TABLE IF EXISTS support_tickets     CASCADE;
DROP TABLE IF EXISTS sla_policy          CASCADE;
DROP TABLE IF EXISTS automation_impact   CASCADE;

-- Table 1: Support Tickets (raw intake). Category/amount are nullable on purpose:
-- bad data must be stored so the engine can send it to manual review.
CREATE TABLE support_tickets (
    ticket_id               VARCHAR(20)  PRIMARY KEY,
    user_id                 VARCHAR(20)  NOT NULL,
    user_type               VARCHAR(10)  CHECK (user_type IN ('Driver', 'Rider')),
    issue_category          VARCHAR(30),
    amount                  NUMERIC(12,2),
    ticket_status           VARCHAR(20)  NOT NULL,
    created_at              TIMESTAMP    NOT NULL,
    trip_completed          BOOLEAN,      -- extension: needed by the "trip completed" priority rule
    account_access_blocked  BOOLEAN       -- extension: needed by the "driver cannot access account" rule
);

-- Table 2: Ticket History (one row per ticket)
CREATE TABLE ticket_history (
    history_id            VARCHAR(20) PRIMARY KEY,
    ticket_id             VARCHAR(20) NOT NULL UNIQUE REFERENCES support_tickets(ticket_id),
    previous_contacts     INTEGER     NOT NULL CHECK (previous_contacts >= 0),
    unresolved_hours      NUMERIC(6,2) NOT NULL CHECK (unresolved_hours >= 0),
    previous_escalations  INTEGER     NOT NULL DEFAULT 0 CHECK (previous_escalations >= 0)
);

-- Table 3: Ticket Resolution (only for tickets the engine routed)
CREATE TABLE ticket_resolution (
    ticket_id                VARCHAR(20) PRIMARY KEY REFERENCES support_tickets(ticket_id),
    assigned_team            VARCHAR(30) NOT NULL,
    priority                 VARCHAR(10) NOT NULL CHECK (priority IN ('Critical', 'High', 'Medium', 'Low')),
    escalation_status        VARCHAR(20) NOT NULL CHECK (escalation_status IN ('Escalated', 'Not Escalated')),
    resolution_time_minutes  INTEGER     CHECK (resolution_time_minutes >= 0)   -- NULL = not resolved yet
);

-- Extra: one row per ticket, whatever the engine decided (routed, manual review, linked, ...)
CREATE TABLE routing_decisions (
    ticket_id              VARCHAR(20) PRIMARY KEY REFERENCES support_tickets(ticket_id),
    disposition            VARCHAR(20) NOT NULL
                           CHECK (disposition IN ('ROUTED', 'MANUAL_REVIEW', 'LINKED_TO_EXISTING', 'SKIPPED_NOT_OPEN', 'DUPLICATE_ID')),
    assigned_team          VARCHAR(30),
    priority               VARCHAR(10),
    sla_minutes            INTEGER,
    escalation_reasons     TEXT[] NOT NULL DEFAULT '{}',
    escalation_targets     TEXT[] NOT NULL DEFAULT '{}',
    linked_ticket_id       VARCHAR(20),
    manual_review_reasons  TEXT[] NOT NULL DEFAULT '{}'
);

-- Reference: SLA per priority (Policy 4)
CREATE TABLE sla_policy (
    priority     VARCHAR(10) PRIMARY KEY,
    sla_minutes  INTEGER NOT NULL,
    sort_order   INTEGER NOT NULL
);
INSERT INTO sla_policy (priority, sla_minutes, sort_order) VALUES
    ('Critical', 15, 1), ('High', 120, 2), ('Medium', 480, 3), ('Low', 1440, 4);

-- Reference: hypothetical before/after figures from the brief (NOT real Uber data)
CREATE TABLE automation_impact (
    metric           VARCHAR(40) PRIMARY KEY,
    unit             VARCHAR(10) NOT NULL,
    before_value     NUMERIC     NOT NULL,
    after_value      NUMERIC     NOT NULL,
    lower_is_better  BOOLEAN     NOT NULL DEFAULT TRUE
);
INSERT INTO automation_impact (metric, unit, before_value, after_value) VALUES
    ('Average assignment time',     'minutes', 15,  2),
    ('Manual routing percentage',   '%',       100, 20),
    ('Average resolution time',     'minutes', 180, 130),
    ('Tickets requiring escalation','%',       25,  18);

CREATE INDEX idx_tickets_user_category ON support_tickets (user_id, issue_category);
CREATE INDEX idx_tickets_created       ON support_tickets (created_at);
