import { expect, test } from "@playwright/test";
import { USERS, reseed } from "./seed";
import { expectToast, login } from "./helpers";

test.beforeAll(async () => {
  await reseed({ tailorMustChange: true });
});

test("tailor: first login, log production, request withdrawal", async ({ page }) => {
  await login(page, USERS.tailor.input, USERS.tailor.password);
  await expect(page).toHaveURL(/\/change-password/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("كلمة المرور الحالية").fill(USERS.tailor.password);
  await page.getByLabel("كلمة المرور الجديدة", { exact: true }).fill("newpass1");
  await page.getByLabel("تأكيد كلمة المرور الجديدة").fill("newpass1");
  await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await page.waitForURL(/\/home/);

  await expect(page.getByText("0.00")).toBeVisible();
  await page.getByRole("link", { name: "سجّل إنتاج اليوم" }).click();
  await page.waitForURL(/\/production\/new/);
  await page.getByLabel("الصنف").first().selectOption({ label: "ثوب" });
  await page.getByLabel("العدد").first().fill("١٠");
  await page.getByRole("button", { name: "إضافة صنف" }).click();
  await page.getByLabel("الصنف").nth(1).selectOption({ label: "صنف جديد…" });
  await page.getByLabel("اسم الصنف").fill("عباية");
  await page.getByLabel("العدد").nth(1).fill("2");
  await page.getByRole("button", { name: "إرسال للمراجعة" }).click();
  await page.waitForURL(/\/production(\?|$)/);
  await expect(page.getByText("بانتظار المراجعة")).toBeVisible();
  await expect(page.getByText("ثوب × 10")).toBeVisible();
  await expect(page.getByText("عباية × 2")).toBeVisible();

  await page.goto("/withdrawals/new");
  await page.getByLabel("المبلغ (ريال)").fill("50");
  await page.getByRole("button", { name: "إرسال الطلب" }).click();
  await expectToast(page, "تم إرسال طلبك");
  await page.goto("/withdrawals/new");
  await expect(page.getByText("لديك طلب سحبية بانتظار الاعتماد")).toBeVisible();
  await expect(page.getByRole("button", { name: "إرسال الطلب" })).toHaveCount(0);
});
