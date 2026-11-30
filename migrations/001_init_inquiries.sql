-- Migration 001: Initial schema for CyberAI Secure inquiries, newsletter subscribers, and compliance audit logs.
-- Compatible with PostgreSQL 15+ and SQLite 3.40+ with minor dialect adjustments.

CREATE TABLE IF NOT EXISTS contact_inquiries (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    company VARCHAR(120),
    package_tier VARCHAR(32) NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    source_ip VARCHAR(64) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created_at
    ON contact_inquiries (created_at);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    source_ip VARCHAR(64) NOT NULL,
    subscribed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    event_type VARCHAR(64) NOT NULL,
    actor_ip VARCHAR(64) NOT NULL,
    resource_id VARCHAR(36) NOT NULL,
    gdpr_consent_recorded BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type
    ON audit_logs (event_type, created_at);
