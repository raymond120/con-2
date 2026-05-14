/**
 * Simulate an inbound WhatsApp message for local development.
 *
 * Usage:
 *   pnpm tsx scripts/simulate-wa.ts +97455500001 "I need a private chef for Friday dinner"
 */
import axios from "axios";

const [, , phone, ...rest] = process.argv;
if (!phone || rest.length === 0) {
  // eslint-disable-next-line no-console
  console.error("usage: simulate-wa.ts <+phone> <message...>");
  process.exit(1);
}
const text = rest.join(" ");
const url = process.env.PUBLIC_API_URL ?? "http://localhost:4000";

(async () => {
  const res = await axios.post(
    `${url}/webhooks/whatsapp`,
    { from: phone, text, id: `sim_${Date.now()}`, contactName: "Simulator" },
    { headers: { "Content-Type": "application/json" } },
  );
  // eslint-disable-next-line no-console
  console.log("ok", res.status, res.data);
})();
