import { redactError, redactString, redactValue } from "../redact";

describe("redactString", () => {
  it("scrubs JWTs", () => {
    const s = "token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV";
    expect(redactString(s)).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(redactString(s)).toContain("[REDACTED]");
  });

  it("scrubs Bearer prefixes", () => {
    const s = "Authorization: Bearer abcdef1234567890";
    expect(redactString(s)).not.toContain("abcdef1234567890");
  });

  it("scrubs E.164 phone numbers", () => {
    const s = "Call +97412345678 now";
    expect(redactString(s)).toBe("Call [REDACTED] now");
  });

  it("scrubs emails", () => {
    expect(redactString("hi alice@example.com bye")).toBe("hi [REDACTED] bye");
  });
});

describe("redactValue", () => {
  it("redacts sensitive keys recursively", () => {
    const input = {
      ok: true,
      user: {
        email: "a@b.com",
        phoneE164: "+97412345678",
        token: "abc.def.ghi",
        nested: {
          authorization: "Bearer xyz",
          safe: "kept",
        },
      },
      list: [{ password: "p" }, { secret: "s" }],
    };
    const out = redactValue(input) as Record<string, unknown>;
    const user = out.user as Record<string, unknown>;
    const nested = user.nested as Record<string, unknown>;
    const list = out.list as Array<Record<string, unknown>>;

    expect(out.ok).toBe(true);
    expect(user.email).toBe("[REDACTED]");
    expect(user.phoneE164).toBe("[REDACTED]");
    expect(user.token).toBe("[REDACTED]");
    expect(nested.authorization).toBe("[REDACTED]");
    expect(nested.safe).toBe("kept");
    expect(list[0].password).toBe("[REDACTED]");
    expect(list[1].secret).toBe("[REDACTED]");
  });

  it("scrubs PII patterns embedded in plain strings", () => {
    expect(redactValue({ note: "ping +97412345678 ASAP" })).toEqual({
      note: "ping [REDACTED] ASAP",
    });
  });

  it("handles primitives and nulls", () => {
    expect(redactValue(null)).toBeNull();
    expect(redactValue(undefined)).toBeUndefined();
    expect(redactValue(42)).toBe(42);
    expect(redactValue(true)).toBe(true);
  });

  it("caps recursion depth", () => {
    type Nested = { next?: Nested };
    const deep: Nested = {};
    let cursor: Nested = deep;
    for (let i = 0; i < 12; i++) {
      cursor.next = {};
      cursor = cursor.next;
    }
    expect(() => redactValue(deep)).not.toThrow();
  });
});

describe("redactError", () => {
  it("scrubs message and stack content", () => {
    const e = new Error("phone +97412345678 leaked");
    const out = redactError(e);
    expect(out.name).toBe("Error");
    expect(out.message).toBe("phone [REDACTED] leaked");
  });

  it("handles non-Error values", () => {
    expect(redactError("plain string")).toEqual({ name: "NonError", message: "plain string" });
  });
});
