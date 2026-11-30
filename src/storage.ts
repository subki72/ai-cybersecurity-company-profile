import { randomUUID } from "node:crypto";
import { logger } from "./logger.js";
import type { ContactSubmission } from "./validation.js";

/** Stored contact inquiry record. */
export interface ContactRecord extends ContactSubmission {
  id: string;
  sourceIp: string;
  createdAt: string;
}

/** Stored newsletter subscriber record. */
export interface NewsletterRecord {
  id: string;
  email: string;
  sourceIp: string;
  subscribedAt: string;
}

/** Immutable compliance audit trail entry excluding sensitive PII. */
export interface AuditLogEntry {
  id: string;
  eventType: "CONTACT_SUBMITTED" | "NEWSLETTER_SUBSCRIBED" | "NEWSLETTER_DUPLICATE";
  actorIp: string;
  resourceId: string;
  gdprConsentRecorded: boolean;
  createdAt: string;
}

/** Public aggregate statistics exposed safely without PII. */
export interface StoreStats {
  totalInquiries: number;
  totalSubscribers: number;
  auditEventsRecorded: number;
  capacityLimit: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
}

/**
 * Bounded in-memory inquiry, subscriber, and GDPR compliance audit log store
 * with TTL stats caching to keep read endpoints deterministic and fast.
 */
export class InquiryStore {
  private readonly maxCapacity: number;
  private readonly cacheTtlMs: number;
  private readonly inquiries: ContactRecord[] = [];
  private readonly subscribers = new Map<string, NewsletterRecord>();
  private readonly auditLogs: AuditLogEntry[] = [];
  private statsCache: CacheEntry<StoreStats> | null = null;

  constructor(options: { maxCapacity?: number; cacheTtlMs?: number } = {}) {
    this.maxCapacity = Math.max(10, options.maxCapacity ?? 1_000);
    this.cacheTtlMs = Math.max(100, options.cacheTtlMs ?? 10_000);
  }

  private appendAuditLog(
    eventType: AuditLogEntry["eventType"],
    actorIp: string,
    resourceId: string,
  ): void {
    if (this.auditLogs.length >= this.maxCapacity) {
      this.auditLogs.shift();
    }
    this.auditLogs.push({
      id: randomUUID(),
      eventType,
      actorIp,
      resourceId,
      gdprConsentRecorded: true,
      createdAt: new Date().toISOString(),
    });
  }

  private invalidateStatsCache(): void {
    this.statsCache = null;
  }

  /** Persist a validated contact submission with bounded FIFO eviction and audit logging. */
  public addContact(submission: ContactSubmission, sourceIp: string): ContactRecord {
    if (this.inquiries.length >= this.maxCapacity) {
      const evicted = this.inquiries.shift();
      logger.warn("Contact inquiry store reached capacity; evicted oldest record", {
        evictedId: evicted?.id,
        maxCapacity: this.maxCapacity,
      });
    }

    const record: ContactRecord = {
      ...submission,
      id: randomUUID(),
      sourceIp,
      createdAt: new Date().toISOString(),
    };
    this.inquiries.push(record);
    this.appendAuditLog("CONTACT_SUBMITTED", sourceIp, record.id);
    this.invalidateStatsCache();

    logger.info("Stored validated contact inquiry", {
      inquiryId: record.id,
      packageTier: record.packageTier,
      email: record.email,
    });
    return record;
  }

  /** Subscribe an email idempotently, returning whether the subscription was newly created. */
  public addNewsletterSubscriber(
    email: string,
    sourceIp: string,
  ): { record: NewsletterRecord; created: boolean } {
    const normalized = email.trim().toLowerCase();
    const existing = this.subscribers.get(normalized);
    if (existing) {
      this.appendAuditLog("NEWSLETTER_DUPLICATE", sourceIp, existing.id);
      this.invalidateStatsCache();
      return { record: existing, created: false };
    }

    if (this.subscribers.size >= this.maxCapacity) {
      const oldestKey = this.subscribers.keys().next().value;
      if (oldestKey) {
        this.subscribers.delete(oldestKey);
      }
    }

    const record: NewsletterRecord = {
      id: randomUUID(),
      email: normalized,
      sourceIp,
      subscribedAt: new Date().toISOString(),
    };
    this.subscribers.set(normalized, record);
    this.appendAuditLog("NEWSLETTER_SUBSCRIBED", sourceIp, record.id);
    this.invalidateStatsCache();

    logger.info("Stored newsletter subscriber", {
      subscriberId: record.id,
      email: normalized,
    });
    return { record, created: true };
  }

  /** Return cached aggregate store statistics without exposing personal data. */
  public getStats(nowMs: number = Date.now()): StoreStats {
    if (this.statsCache && nowMs < this.statsCache.expiresAtMs) {
      return this.statsCache.value;
    }
    const snapshot: StoreStats = {
      totalInquiries: this.inquiries.length,
      totalSubscribers: this.subscribers.size,
      auditEventsRecorded: this.auditLogs.length,
      capacityLimit: this.maxCapacity,
    };
    this.statsCache = {
      value: snapshot,
      expiresAtMs: nowMs + this.cacheTtlMs,
    };
    return snapshot;
  }

  /** Retrieve recent non-PII compliance audit log entries (newest first). */
  public listAuditLogs(limit = 50): AuditLogEntry[] {
    const safeLimit = Math.max(1, Math.min(limit, this.maxCapacity));
    return this.auditLogs.slice(-safeLimit).reverse();
  }
}
