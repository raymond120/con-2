import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import express from "express";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { ConfigService } from "@nestjs/config";
import { assertSafeProductionOrigins, isOriginAllowed, parseAllowedOrigins } from "./config/origins";

export function checkProductionRequirements() {
  if (process.env.NODE_ENV !== "production") return;
  const required = ["ANTHROPIC_API_KEY", "JWT_PRIVATE_KEY", "JWT_PUBLIC_KEY", "ENCRYPTION_KEY", "DATABASE_URL"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`[FATAL] Production requires these env vars: ${missing.join(", ")}`);
    process.exit(1);
  }
  const paymentProvider = process.env.PAYMENT_PROVIDER ?? "mock";
  if (paymentProvider === "mock" && process.env.PAYMENT_ALLOW_MOCK_IN_PRODUCTION !== "true") {
    console.error("[FATAL] PAYMENT_PROVIDER=mock is not allowed in production without PAYMENT_ALLOW_MOCK_IN_PRODUCTION=true.");
    process.exit(1);
  }
  if ((paymentProvider === "stripe" || paymentProvider === "skipcash") && process.env.PAYMENT_LIVE_PROVIDERS_ENABLED !== "true") {
    console.error(`[FATAL] PAYMENT_PROVIDER=${paymentProvider} is not live-implemented in this build. Use mock only for an explicitly allowed demo environment.`);
    process.exit(1);
  }
}

async function bootstrap() {
  checkProductionRequirements();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  const config = app.get(ConfigService);

  // Raw body for webhook signature verification (WhatsApp + payments).
  app.use(
    "/webhooks/whatsapp",
    express.raw({ type: "*/*", limit: "5mb" }),
  );
  app.use(
    "/webhooks/payments",
    express.raw({ type: "application/json", limit: "1mb" }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  const allowedOrigins = parseAllowedOrigins(
    config.get<string>("CORS_ALLOWED_ORIGINS"),
    [config.get<string>("PUBLIC_WEB_ORIGIN") ?? "http://localhost:3001"],
  );
  assertSafeProductionOrigins("CORS_ALLOWED_ORIGINS", allowedOrigins);
  app.enableCors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOrigins)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix("v1", { exclude: ["webhooks/(.*)", "health/(.*)", "metrics"] });

  const port = Number(config.get("PORT") ?? 4000);
  await app.listen(port, "0.0.0.0");
  Logger.log(`API listening on :${port}`, "Bootstrap");
}

bootstrap().catch((err) => {
  console.error("Fatal bootstrap error", err);
  process.exit(1);
});
