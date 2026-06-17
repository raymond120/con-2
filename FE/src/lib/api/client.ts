import axios, { AxiosError, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { env } from "../env";
import { log } from "../logger";
import { peekAccessToken, peekDeviceId, notifyUnauthenticated } from "../security";
import { apiConfig } from "./config";
import { toAppError } from "./errors";

type Meta = {
  requestId: string;
  startedAt: number;
  retried: number;
  /** Avoid double-logging timing on the retry shell. */
  isRetry?: boolean;
};

declare module "axios" {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export interface InternalAxiosRequestConfig<D = any> {
    __meta?: Meta;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export interface AxiosRequestConfig<D = any> {
    __meta?: Meta;
    /** Override the default retries for this call. */
    retries?: number;
    /** Used by mutation callers; never set automatically. */
    idempotencyKey?: string;
  }
}

function rid(): string {
  const r = (n: number) =>
    Math.floor(Math.random() * n)
      .toString(16)
      .padStart(2, "0");
  return `${r(256)}${r(256)}-${r(256)}${r(256)}-4${r(16).slice(1)}${r(256).slice(0, 1)}-${r(256)}-${r(256)}${r(256)}${r(256)}`;
}

export const apiClient = axios.create({
  baseURL: apiConfig.baseURL,
  timeout: apiConfig.timeoutMs,
  // Send cookies for the web build (BE issues an httpOnly cookie). Native
  // builds will use a Bearer header populated by the auth workstream.
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((cfg: InternalAxiosRequestConfig) => {
  const meta: Meta = cfg.__meta ?? {
    requestId: rid(),
    startedAt: Date.now(),
    retried: 0,
  };
  cfg.__meta = meta;

  cfg.headers = cfg.headers ?? {};
  cfg.headers[apiConfig.headers.requestId] = meta.requestId;
  cfg.headers[apiConfig.headers.client] = `${env.APP_NAME}/${env.APP_VERSION} (${env.PLATFORM})`;

  const deviceId = peekDeviceId();
  if (deviceId) cfg.headers[apiConfig.headers.deviceId] = deviceId;

  const token = peekAccessToken();
  if (token && !cfg.headers.Authorization) {
    cfg.headers.Authorization = `Bearer ${token}`;
  }

  if (cfg.idempotencyKey) {
    cfg.headers["Idempotency-Key"] = cfg.idempotencyKey;
  }

  log.debug("api", "request", {
    data: {
      method: (cfg.method ?? "get").toUpperCase(),
      url: cfg.url,
      retried: meta.retried,
    },
    requestId: meta.requestId,
  });
  return cfg;
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldRetry(method: string, err: AxiosError, attempt: number, max: number): boolean {
  if (attempt >= max) return false;
  const m = method.toUpperCase();
  if (m !== "GET" && m !== "HEAD") return false;
  if (!err.response) return true; // network error
  return err.response.status >= 500 && err.response.status < 600;
}

apiClient.interceptors.response.use(
  (res: AxiosResponse) => {
    const meta = res.config.__meta;
    if (meta) {
      const duration = Date.now() - meta.startedAt;
      const level = duration > apiConfig.slowMs ? "warn" : "debug";
      log[level]("api", level === "warn" ? "slow response" : "response", {
        data: {
          method: (res.config.method ?? "get").toUpperCase(),
          url: res.config.url,
          status: res.status,
          durationMs: duration,
          retried: meta.retried,
        },
        requestId: meta.requestId,
      });
    }
    return res;
  },
  async (err: AxiosError) => {
    const cfg = err.config as InternalAxiosRequestConfig | undefined;
    const meta = cfg?.__meta;
    const method = (cfg?.method ?? "get").toUpperCase();
    const maxRetries = cfg?.retries ?? apiConfig.retries;

    if (cfg && meta && shouldRetry(method, err, meta.retried, maxRetries)) {
      meta.retried += 1;
      const backoff = Math.min(
        apiConfig.retryCapMs,
        apiConfig.retryBaseMs * Math.pow(2, meta.retried - 1),
      );
      log.warn("api", "retrying", {
        data: { url: cfg.url, attempt: meta.retried, backoff },
        requestId: meta.requestId,
      });
      await sleep(backoff);
      return apiClient.request(cfg);
    }

    const appErr = toAppError(err);
    log.warn("api", "request failed", {
      data: {
        kind: appErr.kind,
        status: appErr.status,
        endpoint: appErr.endpoint,
        durationMs: meta ? Date.now() - meta.startedAt : undefined,
      },
      requestId: appErr.requestId ?? meta?.requestId,
    });
    if (appErr.kind === "auth") notifyUnauthenticated();
    return Promise.reject(appErr);
  },
);

/** Thin typed wrappers — endpoints use these and never axios directly. */
export const http = {
  get: <T>(url: string, cfg?: AxiosRequestConfig) =>
    apiClient.get<T>(url, cfg).then((r) => r.data),
  post: <T>(url: string, body?: unknown, cfg?: AxiosRequestConfig) =>
    apiClient.post<T>(url, body, cfg).then((r) => r.data),
  patch: <T>(url: string, body?: unknown, cfg?: AxiosRequestConfig) =>
    apiClient.patch<T>(url, body, cfg).then((r) => r.data),
  delete: <T>(url: string, cfg?: AxiosRequestConfig) =>
    apiClient.delete<T>(url, cfg).then((r) => r.data),
};

export type Http = typeof http;
