import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Readable } from "stream";

/**
 * Thin S3 wrapper, used for operator avatars and (later) ticket attachments.
 * Backed by MinIO in dev (compose service `minio` on :9000) and any S3-compatible
 * bucket in prod via env vars (S3_ENDPOINT, S3_REGION, S3_BUCKET, ...).
 *
 * Objects are written with a public-ish prefix (`avatars/`) and streamed back
 * through the API at GET /v1/avatars/:key. We deliberately do NOT expose MinIO
 * directly to the browser to avoid CORS surprises and to keep auth in one place.
 */
@Injectable()
export class S3Service implements OnModuleInit {
  private readonly log = new Logger(S3Service.name);
  private readonly client: S3Client;
  readonly bucket: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = config.getOrThrow<string>("S3_BUCKET");
    this.client = new S3Client({
      endpoint: config.getOrThrow<string>("S3_ENDPOINT"),
      region: config.get<string>("S3_REGION") ?? "us-east-1",
      credentials: {
        accessKeyId: config.getOrThrow<string>("S3_ACCESS_KEY"),
        secretAccessKey: config.getOrThrow<string>("S3_SECRET_KEY"),
      },
      forcePathStyle: this.parseBool(config.get("S3_FORCE_PATH_STYLE")) ?? true,
    });
  }

  async onModuleInit() {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.log.log(`Created bucket ${this.bucket}`);
      } catch (err) {
        this.log.warn(
          `Could not ensure bucket ${this.bucket}: ${(err as Error).message}`,
        );
      }
    }
  }

  async putObject(args: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: args.key,
        Body: args.body,
        ContentType: args.contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  }

  /**
   * Presigned GET URL for direct-from-bucket downloads. Useful for large files
   * (e.g. legal documents) where we don't want to stream through the API.
   * Defaults to 5 minutes which is short enough to mitigate URL leakage.
   */
  async presignGet(key: string, expiresInSec = 300): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: expiresInSec },
    );
  }

  /**
   * Presigned PUT URL so trusted clients (operator browser) can upload directly
   * without round-tripping through the API. The API still validates content
   * before recording metadata.
   */
  async presignPut(args: {
    key: string;
    contentType: string;
    expiresInSec?: number;
  }): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: args.key,
        ContentType: args.contentType,
      }),
      { expiresIn: args.expiresInSec ?? 300 },
    );
  }

  async getObject(
    key: string,
  ): Promise<{ body: Readable; contentType: string | undefined } | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return {
        body: res.Body as Readable,
        contentType: res.ContentType,
      };
    } catch (err) {
      const code = (err as { name?: string }).name;
      if (code === "NoSuchKey" || code === "NotFound") return null;
      throw err;
    }
  }

  /** Head-bucket probe for readiness dashboards (`GET /health/deep`). */
  async bucketReachable(): Promise<{ ok: boolean; message?: string }> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return { ok: true };
    } catch (err) {
      return { ok: false, message: (err as Error).message };
    }
  }

  private parseBool(v: unknown): boolean | undefined {
    if (v === undefined || v === null) return undefined;
    if (typeof v === "boolean") return v;
    return String(v).toLowerCase() === "true";
  }
}
