import makeWASocket, {
  BufferJSON, DisconnectReason, fetchLatestBaileysVersion, initAuthCreds, proto,
  type AuthenticationCreds, type SignalDataTypeMap, type WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { recordConnectionState } from "@/server/services/whatsapp";
import type { MessageChannel } from "./channel";

const toJson = (v: unknown) => JSON.parse(JSON.stringify(v, BufferJSON.replacer)) as Prisma.InputJsonValue;
const fromJson = (v: unknown) => JSON.parse(JSON.stringify(v), BufferJSON.reviver);

async function readKey(key: string) {
  const r = await prisma.whatsAppAuth.findUnique({ where: { key } });
  return r ? fromJson(r.value) : null;
}
async function writeKey(key: string, value: unknown) {
  await prisma.whatsAppAuth.upsert({ where: { key }, create: { key, value: toJson(value) }, update: { value: toJson(value) } });
}

/** Baileys auth state persisted in Postgres (survives container restarts). */
async function loadDbAuthState() {
  const creds: AuthenticationCreds = (await readKey("creds")) ?? initAuthCreds();
  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
          const out: { [id: string]: SignalDataTypeMap[T] } = {};
          for (const id of ids) {
            let v = await readKey(`${type}-${id}`);
            if (type === "app-state-sync-key" && v) v = proto.Message.AppStateSyncKeyData.fromObject(v);
            if (v) out[id] = v;
          }
          return out;
        },
        set: async (data: Record<string, Record<string, unknown>>) => {
          for (const [cat, entries] of Object.entries(data)) {
            for (const [id, v] of Object.entries(entries)) {
              const key = `${cat}-${id}`;
              if (v) await writeKey(key, v);
              else await prisma.whatsAppAuth.deleteMany({ where: { key } });
            }
          }
        },
      },
    },
    saveCreds: () => writeKey("creds", creds),
  };
}

export class BaileysChannel implements MessageChannel {
  private sock: WASocket | null = null;
  private ready = false;
  private stopped = false;
  private log = pino({ level: process.env.WA_LOG_LEVEL ?? "warn" });

  isReady() { return this.ready; }

  async start(): Promise<void> {
    this.stopped = false;
    await recordConnectionState("connecting");
    const { state, saveCreds } = await loadDbAuthState();
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    const sock = makeWASocket({ auth: state, version, logger: this.log as never, printQRInTerminal: false, browser: ["Sahab", "Chrome", "1.0"], markOnlineOnConnect: false });
    this.sock = sock;
    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", async (u) => {
      if (u.qr) await recordConnectionState("qr", u.qr);
      if (u.connection === "open") {
        this.ready = true;
        await recordConnectionState("open");
      }
      if (u.connection === "close") {
        this.ready = false;
        const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
          await prisma.whatsAppAuth.deleteMany({});
          await recordConnectionState("logged_out");
        } else {
          await recordConnectionState("closed");
        }
        if (!this.stopped) setTimeout(() => this.start().catch((e) => this.log.error(e)), 5000);
      }
    });
  }

  async restart(): Promise<void> {
    this.stopped = true;
    this.ready = false;
    try { this.sock?.end(undefined); } catch { /* ignore */ }
    this.sock = null;
    await this.start();
  }

  private jid(phone: string) { return `${phone}@s.whatsapp.net`; }

  async sendText(phone: string, text: string) {
    if (!this.sock) throw new Error("not connected");
    await this.sock.sendMessage(this.jid(phone), { text });
  }

  async sendDocument(phone: string, file: Buffer, fileName: string, caption: string) {
    if (!this.sock) throw new Error("not connected");
    await this.sock.sendMessage(this.jid(phone), { document: file, mimetype: "application/pdf", fileName, caption });
  }
}
