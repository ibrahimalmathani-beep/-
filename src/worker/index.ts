import { BaileysChannel } from "./baileys-channel";
import { processOutbox } from "./outbox";
import { scheduleMonthlyReports } from "./schedule";
import { readStateRaw } from "@/server/services/whatsapp";

const channel = new BaileysChannel();
let busy = false;

async function tick() {
  if (busy) return;
  busy = true;
  try {
    const s = await readStateRaw();
    if (s?.status === "relink_requested") await channel.restart();
    const r = await processOutbox(channel);
    if (r.sent || r.failed) console.log(`outbox: sent ${r.sent}, failed ${r.failed}`);
  } catch (e) {
    console.error("worker tick failed", e);
  } finally {
    busy = false;
  }
}

async function main() {
  console.log("sahab worker starting");
  await channel.start();
  scheduleMonthlyReports();
  setInterval(tick, 10_000);
  setInterval(async () => {
    const s = await readStateRaw().catch(() => null);
    if (s?.status === "relink_requested" && !busy) tick();
  }, 5_000);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
