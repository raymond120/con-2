import * as Joi from "joi";

export const configValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().default(4000),
  TENANT_ID: Joi.string().default("qa-doha"),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),

  S3_ENDPOINT: Joi.string().uri().required(),
  S3_REGION: Joi.string().default("us-east-1"),
  S3_BUCKET: Joi.string().required(),
  S3_ACCESS_KEY: Joi.string().required(),
  S3_SECRET_KEY: Joi.string().required(),
  S3_FORCE_PATH_STYLE: Joi.boolean().default(true),

  JWT_PRIVATE_KEY: Joi.string().required(),
  JWT_PUBLIC_KEY: Joi.string().required(),
  JWT_ACCESS_TTL: Joi.string().default("15m"),
  JWT_REFRESH_TTL: Joi.string().default("30d"),
  ENCRYPTION_KEY: Joi.string().required(),

  WHATSAPP_PROVIDER: Joi.string()
    .valid("cloud", "waha", "wassenger", "twilio", "mock")
    .default("mock"),
  WHATSAPP_PHONE_NUMBER_ID: Joi.string().allow("").optional(),
  WHATSAPP_ACCESS_TOKEN: Joi.string().allow("").optional(),
  WHATSAPP_APP_SECRET: Joi.string().allow("").optional(),
  WHATSAPP_VERIFY_TOKEN: Joi.string().required(),
  WHATSAPP_GRAPH_VERSION: Joi.string().default("v20.0"),
  WHATSAPP_BUSINESS_ACCOUNT_ID: Joi.string().allow("").optional(),

  ANTHROPIC_API_KEY: Joi.string().allow("").optional(),
  ANTHROPIC_ROUTER_MODEL: Joi.string().default("claude-haiku-4-5"),
  ANTHROPIC_SERVICE_MODEL: Joi.string().default("claude-sonnet-4-5"),
  ANTHROPIC_SUMMARIZER_MODEL: Joi.string().default("claude-haiku-4-5"),
  ANTHROPIC_MAX_TOKENS: Joi.number().default(2048),
  ANTHROPIC_TIMEOUT_MS: Joi.number().default(20000),

  // LLM provider selection. "hybrid" = ollama-then-openrouter fallback chain.
  LLM_PROVIDER: Joi.string()
    .valid("openrouter", "anthropic", "ollama", "hybrid", "mock")
    .default("openrouter"),
  OLLAMA_BASE_URL: Joi.string().uri().default("http://localhost:11434"),
  OLLAMA_TIMEOUT_MS: Joi.number().default(90000),

  PUBLIC_API_URL: Joi.string().default("http://localhost:4000"),
  PUBLIC_WEB_URL: Joi.string().default("http://localhost:3001"),
  PUBLIC_WEB_ORIGIN: Joi.string().default("http://localhost:3001"),
  CORS_ALLOWED_ORIGINS: Joi.string().default("http://localhost:3001"),
  REALTIME_ALLOWED_ORIGINS: Joi.string().default("http://localhost:3001"),

  // Phase 1: customer + supplier portal magic-link auth
  MAGIC_LINK_TTL_MIN: Joi.number().default(15),
  SUPPLIER_JWT_TTL: Joi.string().default("12h"),
  CUSTOMER_JWT_TTL: Joi.string().default("30d"),

  // Phase 1: payment provider abstraction (no live integration this cycle)
  PAYMENT_PROVIDER: Joi.string()
    .valid("mock", "stripe", "skipcash")
    .default("mock"),
  PAYMENT_ALLOW_MOCK_IN_PRODUCTION: Joi.boolean().default(false),
  PAYMENT_LIVE_PROVIDERS_ENABLED: Joi.boolean().default(false),
  STRIPE_SECRET_KEY: Joi.string().allow("").optional(),
  STRIPE_WEBHOOK_SECRET: Joi.string().allow("").optional(),
  SKIPCASH_API_KEY: Joi.string().allow("").optional(),
  SKIPCASH_KEY_ID: Joi.string().allow("").optional(),
  PAYMENT_WEBHOOK_SECRET: Joi.string().allow("").optional(),

  LOG_LEVEL: Joi.string().default("info"),
  AI_SHADOW_MODE: Joi.boolean().default(false),
  ENABLE_METRICS: Joi.boolean().default(true),
});

export const loadConfig = () => ({
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  tenantId: process.env.TENANT_ID ?? "qa-doha",
  shadowMode: process.env.AI_SHADOW_MODE === "true",
});
