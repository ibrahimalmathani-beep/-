import { expect, test } from "@playwright/test";
import { USERS, reseed, withDb } from "./seed";
import { expectToast, login } from "./helpers";
import { riyadhToday } from "../src/lib/time";

let tailorId = "";

test.beforeAll(async () => {
  const { tailor, item } = await reseed();
  tailorId = tailor.id;
  await withDb(async (p) => {
    await p.productionEntry.create({
      data: { tailorId, dayKey: riyadhToday(), lines: { create: [{ itemId: item.id, itemName: "ثوب", qtySubmitted: 10 }] } },
    });
    await p.withdrawalRequest.create({
      data: { tailorId, amountHalalas: 50_000, reason: "إيجار", availableAtRequestHalalas: 0, overdraftAtRequest: true },
    });
  });
});

test("supervisor: adjust production, overdraft guard, fine voucher, limited nav", async ({ page }) => {
  await login(page, USERS.supervisor.input, USERS.supervisor.password);

  // Review: 10 → 8 with a reason
  await page.goto("/review");
  await page.getByRole("link", { name: /أحمد الخياط/ }).click();
  await expect(page.getByRole("button", { name: "قبول الكل" })).toBeVisible();
  await page.getByLabel("العدد المعتمد — ثوب").fill("8");
  await page.getByLabel("سبب التعديل").fill("قطعتان فيهما عيب");
  await page.getByRole("button", { name: "اعتماد بعد التعديل" }).click();
  await page.waitForURL(/\/review(\?|$)/);
  await expect(page.getByText("لا يوجد تسجيلات بانتظار المراجعة")).toBeVisible();

  await page.goto(`/tailors/${tailorId}`);
  await expect(page.getByTestId("pieces")).toHaveText("8");
  await expect(page.getByTestId("balance")).toContainText("120.00");

  // Overdraft withdrawal: banner + approve disabled for a supervisor
  await page.goto("/withdrawals");
  await page.getByRole("link", { name: /أحمد الخياط/ }).click();
  await expect(page.getByText("⚠️ الطلب أعلى من الرصيد — المتاح 120.00 ر.س، المطلوب 500.00 ر.س، الفرق 380.00 ر.س")).toBeVisible();
  await expect(page.getByText("الاعتماد بيد المدير")).toBeVisible();
  await expect(page.getByRole("button", { name: "اعتماد وإصدار السند" })).toBeDisabled();

  // Fine → voucher خ-000001 as a PDF
  await page.goto("/deductions/new?type=fine");
  await page.getByLabel("الخياط").selectOption({ label: USERS.tailor.name });
  await page.getByLabel("مبلغ الغرامة (ريال)").fill("٢٥");
  await page.getByLabel("السبب").fill("تأخير تسليم");
  await page.getByRole("button", { name: "تسجيل الغرامة" }).click();
  await expectToast(page, "خ-000001");
  await page.goto(`/tailors/${tailorId}`);
  const link = page.getByRole("link", { name: /سند خ-000001/ });
  await expect(link).toBeVisible();
  const res = await page.request.get((await link.getAttribute("href"))!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  expect((await res.body()).subarray(0, 4).toString()).toBe("%PDF");

  // Nav: no users management for a supervisor
  await page.getByLabel("القائمة").click();
  await expect(page.getByRole("link", { name: "مراجعة الإنتاج" })).toBeVisible();
  await expect(page.getByRole("link", { name: /المستخدمون/ })).toHaveCount(0);
});
