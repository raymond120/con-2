/**
 * Unit tests for OpenRouterClient.
 * Mocks global fetch — no network traffic.
 */

import { OpenRouterClient } from "../ai/openrouter.client";

function makeConfig(overrides: Record<string, string> = {}) {
  const data: Record<string, string> = {
    OPENROUTER_API_KEY: "sk-or-test-key",
    OPENROUTER_HTTP_REFERER: "https://test.qa",
    OPENROUTER_APP_TITLE: "TestApp",
    LLM_MAX_TOKENS: "1024",
    LLM_TIMEOUT_MS: "5000",
    ...overrides,
  };
  return { get: (k: string) => data[k], getOrThrow: (k: string) => data[k] } as any;
}

function mockFetch(status: number, body: object, headers: Record<string, string> = {}) {
  const res = {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
    headers: new Map(Object.entries(headers)),
  };
  global.fetch = jest.fn().mockResolvedValue(res as any);
}

const SUCCESS_RESPONSE = {
  id: "gen-abc",
  model: "openai/gpt-4o-mini",
  choices: [{ message: { role: "assistant", content: '{"hello":"world"}' }, finish_reason: "stop" }],
  usage: { prompt_tokens: 100, completion_tokens: 50, cost: 0.000025 },
};

describe("OpenRouterClient", () => {
  beforeEach(() => jest.clearAllMocks());

  describe("isMock()", () => {
    it("returns true when no API key is set", () => {
      const client = new OpenRouterClient(makeConfig({ OPENROUTER_API_KEY: "" }));
      expect(client.isMock()).toBe(true);
    });

    it("returns false when API key is set", () => {
      const client = new OpenRouterClient(makeConfig());
      expect(client.isMock()).toBe(false);
    });
  });

  describe("call() — request shape", () => {
    it("prepends system message as first OpenAI role:system entry", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      await client.call({
        system: "You are a concierge.",
        messages: [{ role: "user", content: "Hello" }],
        model: "openai/gpt-4o-mini",
      });

      const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
      expect(body.messages[0]).toEqual({ role: "system", content: "You are a concierge." });
      expect(body.messages[1]).toEqual({ role: "user", content: "Hello" });
    });

    it("sends Authorization header with Bearer token", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      await client.call({
        system: "test",
        messages: [{ role: "user", content: "Hi" }],
        model: "openai/gpt-4o-mini",
      });

      const headers = (global.fetch as jest.Mock).mock.calls[0][1].headers;
      expect(headers["Authorization"]).toBe("Bearer sk-or-test-key");
    });

    it("sends HTTP-Referer and X-Title headers", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      await client.call({ system: "s", messages: [{ role: "user", content: "x" }], model: "m" });

      const headers = (global.fetch as jest.Mock).mock.calls[0][1].headers;
      expect(headers["HTTP-Referer"]).toBe("https://test.qa");
      expect(headers["X-Title"]).toBe("TestApp");
    });

    it("adds response_format json_object when responseFormat=json", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "m",
        responseFormat: "json",
      });

      const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
      expect(body.response_format).toEqual({ type: "json_object" });
    });

    it("does NOT add response_format when responseFormat is omitted", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      await client.call({ system: "s", messages: [{ role: "user", content: "x" }], model: "m" });

      const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
      expect(body.response_format).toBeUndefined();
    });
  });

  describe("call() — response parsing", () => {
    it("extracts text from choices[0].message.content", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      const result = await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "openai/gpt-4o-mini",
      });

      expect(result.text).toBe('{"hello":"world"}');
    });

    it("maps usage tokens correctly", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      const result = await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "openai/gpt-4o-mini",
      });

      expect(result.inputTokens).toBe(100);
      expect(result.outputTokens).toBe(50);
    });

    it("captures cost from usage.cost", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      const result = await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "openai/gpt-4o-mini",
      });

      expect(result.costUsd).toBe(0.000025);
    });

    it("returns null costUsd when usage.cost is absent", async () => {
      const noUsageResp = { ...SUCCESS_RESPONSE, usage: {} };
      mockFetch(200, noUsageResp);
      const client = new OpenRouterClient(makeConfig());

      const result = await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "m",
      });

      expect(result.costUsd).toBeNull();
    });

    it("captures finish_reason as rawStopReason", async () => {
      mockFetch(200, SUCCESS_RESPONSE);
      const client = new OpenRouterClient(makeConfig());

      const result = await client.call({
        system: "s",
        messages: [{ role: "user", content: "x" }],
        model: "m",
      });

      expect(result.rawStopReason).toBe("stop");
    });
  });

  describe("call() — error path", () => {
    it("throws on non-2xx response", async () => {
      mockFetch(429, { error: { message: "Rate limited" } });
      const client = new OpenRouterClient(makeConfig());

      await expect(
        client.call({ system: "s", messages: [{ role: "user", content: "x" }], model: "m" }),
      ).rejects.toThrow("OpenRouter 429");
    });
  });

  describe("mock mode", () => {
    it("returns a valid JSON string when no key is set (EN)", async () => {
      const client = new OpenRouterClient(makeConfig({ OPENROUTER_API_KEY: "" }));

      const result = await client.call({
        system: "service prompt",
        messages: [{ role: "user", content: "I need a car" }],
        model: "openai/gpt-4o-mini",
      });

      expect(() => JSON.parse(result.text)).not.toThrow();
      const parsed = JSON.parse(result.text);
      expect(parsed).toHaveProperty("service_type");
      expect(result.rawStopReason).toBe("mock");
    });

    it("returns Arabic response for Arabic input", async () => {
      const client = new OpenRouterClient(makeConfig({ OPENROUTER_API_KEY: "" }));

      const result = await client.call({
        system: "service prompt",
        messages: [{ role: "user", content: "أحتاج سيارة" }],
        model: "openai/gpt-4o-mini",
      });

      const parsed = JSON.parse(result.text);
      expect(parsed.language_detected).toBe("ar");
      expect(parsed.response_to_customer).toMatch(/[\u0600-\u06FF]/);
    });
  });
});
