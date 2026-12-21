import { expect, test } from "@playwright/test";
import { USERS, reseed, withDb } from "./seed";
import { expectToast, login } from "./helpers";
import { riyadhMonthKey } from "../src/lib/time";

test.beforeAll(async () => {
  const { tailor } = await reseed();
  await withDb(async (p) => {
    await p.withdrawalRequest.create({
      data: { tailorId: tailor.id, amountHalalas: 50_000, reason: "علاج", availableAtRequestHalalas: 0, overdraftAtRequest: true },
    });
    await p.whatsAppState.upsert({ where: { id: 1 }, create: { id: 1, status: "qr", qr: "2@sahab-e2e-qr" }, update: { status: "qr", qr: "2@sahab-e2e-qr" } });
  });
});

test("manager: users & permissions, overdraft approval, dashboard, QR, Excel, audit", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await login(page, USERS.manager.input, USERS.manager.password);

  // Create a supervisor, then remove fine.record
  await page.goto("/users/new");
  await page.getByLabel("الاسم").fill("خالد المشرف");
  await page.getByLabel("رقم الجوال").fill("0554444444");
  await page.getByLabel("الدور").selectOption({ label: "مشرف" });
  await page.getByLabel("كلمة مرور مؤقتة").fill("kh1234");
  await page.getByRole("button", { name: "إنشاء المستخدم" }).click();
  await page.waitForURL(/\/users\/(?!new)[^/]+$/);
  await expect(page.getByLabel("تسجيل غرامات")).toBeChecked();
  await page.getByLabel("تسجيل غرامات").uncheck();
  await page.getByRole("button", { name: "حفظ الصلاحيات" }).click();
  await expectToast(page, "تم حفظ الصلاحيات");

  // Approve the overdraft withdrawal → negative balance in red on the dashboard
  await page.goto("/withdrawals");
  await page.getByRole("link", { name: /أحمد الخياط/ }).click();
  await expect(page.getByText(/الطلب أعلى من الرصيد/)).toBeVisible();
  await page.getByRole("button", { name: "اعتماد وإصدار السند" }).click();
  await page.waitForURL(/\/withdrawals\?done=approve/);
  await page.goto("/dashboard");
  const neg = page.getByTestId("negative-balances");
  await expect(neg).toContainText("أحمد الخياط");
  await expect(neg.getByText("-500.00")).toBeVisible();
  await expect(neg.locator(".text-red-700").first()).toBeVisible();

  // WhatsApp QR
  await page.goto("/settings");
  await expect(page.getByText("بانتظار مسح رمز QR")).toBeVisible();
  const qr = page.getByRole("img", { name: "رمز QR لربط واتساب" });
  await expect(qr).toBeVisible();
  expect(await qr.getAttribute("src")).toMatch(/^data:image\/png;base64,/);

  // Excel monthly summary
  await page.goto("/reports");
  const href = await page.getByRole("link", { name: "تنزيل ملخص الشهر (Excel)" }).getAttribute("href");
  expect(href).toContain(`month=${riyadhMonthKey(new Date())}`);
  const xlsx = await page.request.get(href!);
  expect(xlsx.status()).toBe(200);
  expect(xlsx.headers()["content-type"]).toContain("spreadsheetml");

  // Audit lists the permission change
  await page.goto("/audit");
  await expect(page.getByRole("row").filter({ hasText: "تعديل مستخدم" }).filter({ hasText: "خالد المشرف" })).toBeVisible();

  // The new supervisor no longer sees fines
  await page.getByLabel("القائمة").click();
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.waitForURL(/\/login/);
  await login(page, "0554444444", "kh1234");
  await page.getByLabel("كلمة المرور الحالية").fill("kh1234");
  await page.getByLabel("كلمة المرور الجديدة", { exact: true }).fill("kh5678");
  await page.getByLabel("تأكيد كلمة المرور الجديدة").fill("kh5678");
  await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await page.waitForURL(/\/home/);
  await page.goto("/deductions/new?type=fine");
  await expect(page.getByRole("button", { name: "تسجيل التالف" })).toBeVisible();
  await expect(page.getByRole("button", { name: "تسجيل الغرامة" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "غرامة" })).toHaveCount(0);
});
