import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import express from "express";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { ConfigService } from "@nestjs/config";

function checkProductionRequirements() {
  if (process.env.NODE_ENV !== "production") return;
  const required = ["ANTHROPIC_API_KEY", "JWT_PRIVATE_KEY", "JWT_PUBLIC_KEY", "ENCRYPTION_KEY", "DATABASE_URL"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`[FATAL] Production requires these env vars: ${missing.join(", ")}`);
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

  app.enableCors({
    origin: [
      config.get<string>("PUBLIC_WEB_URL") ?? "http://localhost:3001",
      "http://localhost:3000",
      "http://localhost:3001",
    ],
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
