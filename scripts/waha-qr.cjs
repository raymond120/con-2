#!/usr/bin/env node
/**
 * WAHA pairing helper.
 *
 * - Polls WAHA's session state.
 * - When the session is SCAN_QR_CODE, downloads the QR as waha-qr.png and
 *   opens it with the OS default image viewer.
 * - Refreshes the PNG every ~6 seconds so the on-screen image always matches
 *   the live QR (Baileys cycles the QR every ~20s).
 * - If the session moves to FAILED (Baileys gave up), automatically restarts
 *   it once and resumes.
 * - Exits 0 with a success message when the session reaches WORKING.
 *
 * Usage:
 *   node scripts/waha-qr.cjs
 *
 * Env:
 *   WAHA_BASE_URL  default http://localhost:3030
 *   WAHA_SESSION   default "default"
 *   WAHA_API_KEY   default "conserige-waha-dev-key"
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { URL } = require("url");

const baseUrl = process.env.WAHA_BASE_URL || "http://localhost:3030";
const session = process.env.WAHA_SESSION || "default";
const apiKey = process.env.WAHA_API_KEY || "conserige-waha-dev-key";

const headers = apiKey ? { "X-Api-Key": apiKey } : {};
const qrPath = path.resolve(__dirname, "..", "waha-qr.png");
const QR_REFRESH_MS = 6_000;
const POLL_INTERVAL_MS = 2_000;

function request(method, urlStr, accept = "application/json") {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port || 80,
        path: u.pathname + u.search,
        method,
        headers: { ...headers, Accept: accept },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

async function getSessionStatus() {
  const res = await request("GET", `${baseUrl}/api/sessions/${session}`);
  if (res.status === 404) return null;
  if (res.status >= 400) {
    throw new Error(`Session lookup ${res.status}: ${res.body.toString("utf8").slice(0, 200)}`);
  }
  try {
    return JSON.parse(res.body.toString("utf8"));
  } catch {
    return null;
  }
}

async function restartSession() {
  const res = await request("POST", `${baseUrl}/api/sessions/${session}/restart`);
  if (res.status >= 400) {
    throw new Error(
      `Restart failed ${res.status}: ${res.body.toString("utf8").slice(0, 200)}`,
    );
  }
}

async function downloadQr() {
  const res = await request(
    "GET",
    `${baseUrl}/api/${session}/auth/qr?format=image`,
    "image/png",
  );
  if (res.status !== 200) {
    throw new Error(`QR download ${res.status}: ${res.body.toString("utf8").slice(0, 200)}`);
  }
  fs.writeFileSync(qrPath, res.body);
}

function openFile(filePath) {
  const platform = process.platform;
  if (platform === "win32") {
    spawn("cmd", ["/c", "start", "", filePath], { detached: true, stdio: "ignore" }).unref();
  } else if (platform === "darwin") {
    spawn("open", [filePath], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [filePath], { detached: true, stdio: "ignore" }).unref();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`▶ WAHA pairing helper`);
  console.log(`  base : ${baseUrl}`);
  console.log(`  sess : ${session}\n`);
  console.log(`  Tip: you can also pair from the dashboard at ${baseUrl}`);
  console.log(`       (login: dev / dev — the dashboard auto-refreshes the QR live)\n`);

  let qrOpened = false;
  let lastQrAt = 0;
  let restartedOnce = false;
  const startedAt = Date.now();
  const TIMEOUT_MS = 10 * 60_000;

  while (Date.now() - startedAt < TIMEOUT_MS) {
    let status;
    try {
      status = await getSessionStatus();
    } catch (err) {
      console.error(`  Cannot reach WAHA: ${err.message}`);
      await sleep(POLL_INTERVAL_MS);
      continue;
    }

    const state = status?.status || "UNKNOWN";

    if (state === "WORKING") {
      const me = status?.me;
      console.log(`\n✅ Session "${session}" is WORKING.`);
      if (me?.id) console.log(`   Paired number : ${me.id}`);
      if (me?.pushName) console.log(`   Profile name  : ${me.pushName}`);
      console.log(`\n   Send a WhatsApp message to the paired number from another phone.`);
      console.log(`   It lands at http://localhost:3001/dashboard/conversations`);
      try { fs.unlinkSync(qrPath); } catch {}
      return;
    }

    if (state === "FAILED") {
      if (!restartedOnce) {
        console.log(`\n⚠  Session went to FAILED (QR not scanned in time). Restarting once...`);
        try {
          await restartSession();
          restartedOnce = true;
          qrOpened = false;
          await sleep(3_000);
          continue;
        } catch (err) {
          console.error(`  Restart failed: ${err.message}`);
          process.exit(1);
        }
      } else {
        console.error(`\n⚠  Session FAILED again. Open the dashboard and pair from there:`);
        console.error(`     ${baseUrl}   (login: dev / dev)`);
        process.exit(1);
      }
    }

    if (state === "SCAN_QR_CODE") {
      const now = Date.now();
      if (now - lastQrAt > QR_REFRESH_MS) {
        try {
          await downloadQr();
          lastQrAt = now;
          if (!qrOpened) {
            console.log(`📱 QR ready → ${qrPath}`);
            console.log(`   On your phone (the one to pair, e.g. +97472072367):`);
            console.log(`     WhatsApp → Settings → Linked devices → Link a device`);
            console.log(`     Scan the QR now (refreshes every ~6s automatically)\n`);
            openFile(qrPath);
            qrOpened = true;
          } else {
            process.stdout.write(`  · QR refreshed at ${new Date(now).toLocaleTimeString()}\r`);
          }
        } catch (err) {
          console.error(`  QR download failed: ${err.message}`);
        }
      }
    }

    await sleep(POLL_INTERVAL_MS);
  }

  console.error("\n⏱  Timed out after 10 min. Open the dashboard:");
  console.error(`     ${baseUrl}   (login: dev / dev)`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
