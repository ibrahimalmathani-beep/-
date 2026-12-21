import QRCode from "qrcode";
import { getActor } from "@/server/auth/actor";
import { getWhatsAppState, type WaStatus } from "@/server/services/whatsapp";
import { getSetting } from "@/server/services/settings";
import { relinkWhatsappAction, retryFailedAction, setAutoSendAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DateTime, Page, Section } from "@/components/ui";

const STATUS: Record<WaStatus, { label: string; tone: string }> = {
  open: { label: "متصل ويرسل الرسائل", tone: "bg-emerald-50 text-emerald-900" },
  qr: { label: "بانتظار مسح رمز QR", tone: "bg-amber-50 text-amber-900" },
  connecting: { label: "جارٍ الاتصال…", tone: "bg-amber-50 text-amber-900" },
  relink_requested: { label: "طُلب ربط جديد، يظهر الرمز خلال ثوانٍ…", tone: "bg-amber-50 text-amber-900" },
  closed: { label: "غير متصل — الرسائل محفوظة وتُرسل عند عودة الاتصال", tone: "bg-red-50 text-red-900" },
  logged_out: { label: "خرج الرقم من الربط — اطلب ربطًا جديدًا", tone: "bg-red-50 text-red-900" },
};

export default async function Settings() {
  const actor = await getActor();
  const [wa, autoSend] = await Promise.all([getWhatsAppState(actor), getSetting("monthlyReportAutoSend")]);
  const qr = wa.status === "qr" && wa.qr ? await QRCode.toDataURL(wa.qr, { width: 280, margin: 1, color: { dark: "#1F2A55", light: "#FFFFFF" } }) : null;
  const waiting = wa.status === "qr" || wa.status === "connecting" || wa.status === "relink_requested";
  return (
    <Page title="الإعدادات والواتساب" back="/home">
      {waiting && <AutoRefresh seconds={5} />}
      <Section title="ربط الواتساب">
        <p className={`mb-3 rounded-xl px-3 py-2 font-medium ${STATUS[wa.status].tone}`}>{STATUS[wa.status].label}</p>
        {wa.updatedAt && <p className="mb-3 text-sm text-stone-500">آخر تحديث <DateTime d={wa.updatedAt} /></p>}
        {qr && (
          <div className="mb-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="رمز QR لربط واتساب" width={280} height={280} className="mx-auto rounded-xl border border-stone-200" />
            <ol className="mx-auto mt-3 max-w-sm list-decimal space-y-1 ps-5 text-right text-stone-700">
              <li>افتح واتساب على جوال المصنع.</li>
              <li>الإعدادات ← الأجهزة المرتبطة ← ربط جهاز.</li>
              <li>وجّه الكاميرا إلى الرمز. يتجدد الرمز تلقائيًا.</li>
            </ol>
          </div>
        )}
        <div className="mb-3 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-cream p-3"><p className="text-2xl font-bold">{wa.pending}</p><p className="text-sm">رسالة بانتظار الإرسال</p></div>
          <div className="rounded-xl bg-cream p-3"><p className="text-2xl font-bold">{wa.failed}</p><p className="text-sm">رسالة تعذّر إرسالها</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionForm action={relinkWhatsappAction} confirm="فصل الرقم الحالي وطلب رمز QR جديد؟">
            <SubmitButton variant="ghost">ربط رقم جديد</SubmitButton>
          </ActionForm>
          {wa.failed > 0 && (
            <ActionForm action={retryFailedAction}>
              <SubmitButton variant="ghost">إعادة إرسال المتعذّر</SubmitButton>
            </ActionForm>
          )}
        </div>
      </Section>
      <Section title="التقرير الشهري">
        <ActionForm action={setAutoSendAction}>
          <label className="mb-3 flex min-h-11 items-center gap-3">
            <input type="checkbox" name="monthlyReportAutoSend" defaultChecked={autoSend} className="size-5 accent-indigo-brand" />
            إرسال تقرير الشهر لكل خياط تلقائيًا يوم ١ الساعة ٨ صباحًا
          </label>
          <SubmitButton variant="ghost">حفظ</SubmitButton>
        </ActionForm>
      </Section>
    </Page>
  );
}
