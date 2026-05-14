#!/usr/bin/env node
"use strict";

const http = require("http");

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const WEB_URL = process.env.WEB_URL ?? "http://localhost:3001";

let passed = 0;
let failed = 0;

function check(name, url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        console.log(`  ✓ ${name} (${res.statusCode})`);
        passed++;
      } else {
        console.log(`  ✗ ${name} (${res.statusCode})`);
        failed++;
      }
      resolve();
    });
    req.on("error", (err) => {
      console.log(`  ✗ ${name} — ${err.message}`);
      failed++;
      resolve();
    });
    req.setTimeout(5000, () => {
      console.log(`  ✗ ${name} — timeout`);
      failed++;
      req.destroy();
      resolve();
    });
  });
}

async function main() {
  console.log("\nConserige Health Check\n");

  await check("API /health/ready", `${API_URL}/health/ready`);
  await check("API /health/live",  `${API_URL}/health/live`);
  await check("Web UI",            WEB_URL);

  console.log(`\n${passed + failed} checks — ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
