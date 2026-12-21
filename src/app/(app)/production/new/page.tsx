import { getActor } from "@/server/auth/actor";
import { assertCan } from "@/server/permissions";
import { listItems } from "@/server/services/items";
import { BACKDATE_DAYS } from "@/server/services/production";
import { riyadhToday } from "@/lib/time";
import { submitProductionAction } from "@/app/actions/tailor";
import { ProductionForm } from "@/components/ProductionForm";
import { Page } from "@/components/ui";

export default async function NewProduction() {
  const actor = await getActor();
  assertCan(actor, "production.submit");
  const items = (await listItems()).map((i) => ({ id: i.id, name: i.name }));
  const days = Array.from({ length: BACKDATE_DAYS + 1 }, (_, i) => {
    const v = riyadhToday(new Date(Date.now() - i * 86_400_000));
    return { value: v, label: i === 0 ? `اليوم (${v})` : i === 1 ? `أمس (${v})` : v };
  });
  return (
    <Page title="سجّل إنتاج اليوم" back="/home">
      <ProductionForm items={items} days={days} action={submitProductionAction} />
    </Page>
  );
}
