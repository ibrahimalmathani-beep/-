/** Seam between the outbox and a WhatsApp transport (Baileys/QR today, Business API later). */
export interface MessageChannel {
  isReady(): boolean;
  sendText(phone: string, text: string): Promise<void>;
  sendDocument(phone: string, file: Buffer, fileName: string, caption: string): Promise<void>;
}
