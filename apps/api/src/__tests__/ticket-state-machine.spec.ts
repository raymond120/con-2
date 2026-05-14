/**
 * Ticket state machine — Phase 1 transitions.
 *
 * Source of truth lives in [packages/shared/src/enums.ts](../../../../packages/shared/src/enums.ts)
 * `TICKET_TRANSITIONS`. We import it directly so the test fails when the
 * graph drifts from the shared source.
 */

import { TICKET_TRANSITIONS, TicketStatus } from "@conserige/shared";

function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return TICKET_TRANSITIONS[from]?.includes(to) ?? false;
}

describe("Ticket state machine", () => {
  describe("happy path", () => {
    it("DRAFT → INFO_GATHERING", () => {
      expect(canTransition("DRAFT", "INFO_GATHERING")).toBe(true);
    });
    it("INFO_GATHERING → READY_TO_DISPATCH", () => {
      expect(canTransition("INFO_GATHERING", "READY_TO_DISPATCH")).toBe(true);
    });
    it("READY_TO_DISPATCH → DISPATCHED_TO_SUPPLIER (no-quote path)", () => {
      expect(canTransition("READY_TO_DISPATCH", "DISPATCHED_TO_SUPPLIER")).toBe(true);
    });
    it("DISPATCHED_TO_SUPPLIER → IN_PROGRESS", () => {
      expect(canTransition("DISPATCHED_TO_SUPPLIER", "IN_PROGRESS")).toBe(true);
    });
    it("IN_PROGRESS → COMPLETED", () => {
      expect(canTransition("IN_PROGRESS", "COMPLETED")).toBe(true);
    });
  });

  describe("quote + payment path (Phase 1 new edges)", () => {
    it("READY_TO_DISPATCH → QUOTED", () => {
      expect(canTransition("READY_TO_DISPATCH", "QUOTED")).toBe(true);
    });
    it("QUOTED → AWAITING_PAYMENT", () => {
      expect(canTransition("QUOTED", "AWAITING_PAYMENT")).toBe(true);
    });
    it("QUOTED → READY_TO_DISPATCH (re-quote)", () => {
      expect(canTransition("QUOTED", "READY_TO_DISPATCH")).toBe(true);
    });
    it("AWAITING_PAYMENT → PAID", () => {
      expect(canTransition("AWAITING_PAYMENT", "PAID")).toBe(true);
    });
    it("PAID → DISPATCHED_TO_SUPPLIER", () => {
      expect(canTransition("PAID", "DISPATCHED_TO_SUPPLIER")).toBe(true);
    });
    it("PAID → REFUNDED", () => {
      expect(canTransition("PAID", "REFUNDED")).toBe(true);
    });
    it("COMPLETED → REFUNDED (post-fulfilment refund)", () => {
      expect(canTransition("COMPLETED", "REFUNDED")).toBe(true);
    });
  });

  describe("escalation paths", () => {
    it("INFO_GATHERING → ESCALATED", () => {
      expect(canTransition("INFO_GATHERING", "ESCALATED")).toBe(true);
    });
    it("READY_TO_DISPATCH → ESCALATED", () => {
      expect(canTransition("READY_TO_DISPATCH", "ESCALATED")).toBe(true);
    });
    it("DISPATCHED_TO_SUPPLIER → ESCALATED", () => {
      expect(canTransition("DISPATCHED_TO_SUPPLIER", "ESCALATED")).toBe(true);
    });
    it("IN_PROGRESS → ESCALATED", () => {
      expect(canTransition("IN_PROGRESS", "ESCALATED")).toBe(true);
    });
    it("FAILED → ESCALATED", () => {
      expect(canTransition("FAILED", "ESCALATED")).toBe(true);
    });
    it("ESCALATED → READY_TO_DISPATCH (recover)", () => {
      expect(canTransition("ESCALATED", "READY_TO_DISPATCH")).toBe(true);
    });
  });

  describe("blocked / illegal transitions", () => {
    it("DRAFT → COMPLETED (skipping the world)", () => {
      expect(canTransition("DRAFT", "COMPLETED")).toBe(false);
    });
    it("AWAITING_PAYMENT → DISPATCHED_TO_SUPPLIER (must pay first)", () => {
      expect(canTransition("AWAITING_PAYMENT", "DISPATCHED_TO_SUPPLIER")).toBe(false);
    });
    it("CANCELLED → IN_PROGRESS (terminal)", () => {
      expect(canTransition("CANCELLED", "IN_PROGRESS")).toBe(false);
    });
    it("REFUNDED → COMPLETED (terminal)", () => {
      expect(canTransition("REFUNDED", "COMPLETED")).toBe(false);
    });
    it("COMPLETED → CANCELLED (cannot un-complete)", () => {
      expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
    });
    it("PAID → CANCELLED (must go through REFUNDED)", () => {
      expect(canTransition("PAID", "CANCELLED")).toBe(false);
    });
  });

  describe("graph integrity", () => {
    it("every status appears as a key", () => {
      const all: TicketStatus[] = [
        "DRAFT",
        "INFO_GATHERING",
        "READY_TO_DISPATCH",
        "QUOTED",
        "AWAITING_PAYMENT",
        "PAID",
        "DISPATCHED_TO_SUPPLIER",
        "IN_PROGRESS",
        "AWAITING_CONFIRMATION",
        "COMPLETED",
        "CANCELLED",
        "FAILED",
        "BLOCKED",
        "ESCALATED",
        "REFUNDED",
      ];
      for (const s of all) {
        expect(TICKET_TRANSITIONS[s]).toBeDefined();
      }
    });

    it("only references known statuses", () => {
      const known = new Set(Object.keys(TICKET_TRANSITIONS));
      for (const [from, tos] of Object.entries(TICKET_TRANSITIONS)) {
        for (const to of tos) {
          expect(known.has(to)).toBe(true);
        }
        expect(known.has(from)).toBe(true);
      }
    });
  });
});
