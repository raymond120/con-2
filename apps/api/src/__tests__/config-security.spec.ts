import { assertSafeProductionOrigins, isOriginAllowed, parseAllowedOrigins } from "../config/origins";

describe("origin security config", () => {
  const previousNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = previousNodeEnv;
  });

  it("allows explicitly configured origins", () => {
    const allowed = parseAllowedOrigins("https://ops.example.com, http://localhost:3001/");
    expect(isOriginAllowed("https://ops.example.com", allowed)).toBe(true);
    expect(isOriginAllowed("http://localhost:3001", allowed)).toBe(true);
  });

  it("rejects disallowed origins", () => {
    const allowed = parseAllowedOrigins("https://ops.example.com");
    expect(isOriginAllowed("https://evil.example.com", allowed)).toBe(false);
  });

  it("rejects unsafe production realtime/cors defaults", () => {
    process.env.NODE_ENV = "production";
    expect(() => assertSafeProductionOrigins("REALTIME_ALLOWED_ORIGINS", ["*"])).toThrow(/explicit/);
    expect(() => assertSafeProductionOrigins("CORS_ALLOWED_ORIGINS", ["http://localhost:3001"])).toThrow(/localhost/);
  });
});
