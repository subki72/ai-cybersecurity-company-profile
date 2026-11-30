import { describe, expect, it } from "vitest";
import { InquiryStore } from "../src/storage.js";

describe("InquiryStore bounded storage, cache, and audit trail", () => {
  it("should store contacts, invalidate cached stats, and record compliance audit logs", () => {
    const store = new InquiryStore({ maxCapacity: 20, cacheTtlMs: 10_000 });
    const initialStats = store.getStats(1_000);
    expect(initialStats.totalInquiries).toBe(0);
    expect(initialStats.auditEventsRecorded).toBe(0);

    const saved = store.addContact(
      {
        name: "Michael Chang",
        email: "mchang@techcorp.io",
        message: "Requesting enterprise AI audit scoping call.",
        packageTier: "enterprise",
      },
      "192.0.2.10",
    );

    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    const updatedStats = store.getStats(1_500);
    expect(updatedStats.totalInquiries).toBe(1);
    expect(updatedStats.auditEventsRecorded).toBe(1);

    const logs = store.listAuditLogs(10);
    expect(logs).toHaveLength(1);
    expect(logs[0].eventType).toBe("CONTACT_SUBMITTED");
    expect(logs[0].gdprConsentRecorded).toBe(true);
    expect(logs[0].resourceId).toBe(saved.id);
  });

  it("should serve cached stats within TTL without drift", () => {
    const store = new InquiryStore({ maxCapacity: 10, cacheTtlMs: 5_000 });
    const first = store.getStats(2_000);
    const second = store.getStats(4_000);

    expect(second).toBe(first);
  });

  it("should enforce bounded FIFO capacity eviction when inquiries exceed limit", () => {
    const store = new InquiryStore({ maxCapacity: 10 });
    for (let i = 0; i < 12; i += 1) {
      store.addContact(
        {
          name: `Executive ${i}`,
          email: `exec${i}@example.com`,
          message: `Audit inquiry payload number ${i} for resilience testing.`,
          packageTier: "basic",
        },
        "198.51.100.5",
      );
    }

    const stats = store.getStats();
    expect(stats.totalInquiries).toBe(10);
    expect(stats.auditEventsRecorded).toBe(10);
  });

  it("should deduplicate newsletter subscriptions by normalized lowercase email", () => {
    const store = new InquiryStore();
    const first = store.addNewsletterSubscriber("Alice@Company.COM", "203.0.113.1");
    const duplicate = store.addNewsletterSubscriber("  alice@company.com ", "203.0.113.2");

    expect(first.created).toBe(true);
    expect(duplicate.created).toBe(false);
    expect(duplicate.record.id).toBe(first.record.id);
    expect(store.getStats().totalSubscribers).toBe(1);
  });
});
