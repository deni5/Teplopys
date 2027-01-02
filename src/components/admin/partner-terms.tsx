"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { addCommissionRule, updatePartnerTerms } from "@/app/admin/partners/[id]/actions";
import { Button } from "@/components/ui/button";

const field = "h-9 w-full rounded-lg border border-input bg-card px-2 text-sm";
const label = "grid gap-1 text-sm";
const hint = "text-muted-foreground";

export type PartnerTerms = {
  id: string;
  partner_kind: string;
  settlement_model: string;
  revenue_share_bp: number;
  commission_hold_days: number;
  legal_form: string | null;
  contract_number: string | null;
  contract_date: string | null;
  widget_domains: string[];
};

export function PartnerTermsForm({ p }: { p: PartnerTerms }) {
  const [state, action, pending] = useActionState(updatePartnerTerms, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="partnerId" value={p.id} />
      <label className={label}>
        <span className={hint}>Тип партнера</span>
        <select name="partner_kind" defaultValue={p.partner_kind} className={field}>
          <option value="merchant">Магазин або студія</option>
          <option value="platform">Платформа (маркетплейс, сервіс)</option>
        </select>
      </label>
      <label className={label}>
        <span className={hint}>Модель розрахунків</span>
        <select name="settlement_model" defaultValue={p.settlement_model} className={field}>
          <option value="we_sell">А: платять нам, виплачуємо комісію</option>
          <option value="platform_sells">Б: платять платформі, вона утримує комісію</option>
        </select>
      </label>
      <label className={label}>
        <span className={hint}>Базова ставка, %</span>
        <input name="rate" type="number" step="0.01" min={0} max={50} defaultValue={p.revenue_share_bp / 100} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Утримання після доставки, днів</span>
        <input name="hold_days" type="number" min={0} max={90} defaultValue={p.commission_hold_days} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Форма</span>
        <select name="legal_form" defaultValue={p.legal_form ?? ""} className={field}>
          <option value="">Не вказано</option>
          <option value="fop">ФОП</option>
          <option value="tov">ТОВ</option>
        </select>
      </label>
      <label className={label}>
        <span className={hint}>Номер договору</span>
        <input name="contract_number" maxLength={60} defaultValue={p.contract_number ?? ""} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Дата договору</span>
        <input name="contract_date" type="date" defaultValue={p.contract_date ?? ""} className={field} />
      </label>
      <label className={`${label} sm:col-span-2 lg:col-span-1`}>
        <span className={hint}>Домени віджета (через пробіл)</span>
        <input name="widget_domains" defaultValue={p.widget_domains.join(" ")} placeholder="shop.example.com" className={field} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Зберегти умови
        </Button>
        {state && <span className={`text-sm ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</span>}
      </div>
    </form>
  );
}

export function CommissionRuleForm({ partnerId }: { partnerId: string }) {
  const [state, action, pending] = useActionState(addCommissionRule, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="partnerId" value={partnerId} />
      <label className={label}>
        <span className={hint}>Канал</span>
        <select name="channel" className={field}>
          <option value="">Будь-який</option>
          <option value="referral_link">Посилання і сторінка партнера</option>
          <option value="qr_link">QR-код</option>
          <option value="widget">Віджет</option>
          <option value="api">API</option>
          <option value="feed">Фід маркетплейсу</option>
          <option value="manual">Вручну</option>
        </select>
      </label>
      <label className={label}>
        <span className={hint}>Товар</span>
        <select name="product_kind" className={field}>
          <option value="">Будь-який</option>
          <option value="handwritten">Рукописна листівка</option>
          <option value="shop">Товар магазину</option>
        </select>
      </label>
      <label className={label}>
        <span className={hint}>Відсоток, %</span>
        <input name="percent" type="number" step="0.01" min={0} max={50} defaultValue={20} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Фіксована частина, грн</span>
        <input name="fixed" type="number" step="0.01" min={0} defaultValue={0} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Мінімум, грн</span>
        <input name="min" type="number" step="0.01" min={0} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>Максимум, грн</span>
        <input name="max" type="number" step="0.01" min={0} className={field} />
      </label>
      <label className={label}>
        <span className={hint}>База</span>
        <select name="base" defaultValue="service" className={field}>
          <option value="service">Сума послуги (без доставки)</option>
          <option value="total">Повна сума</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={label}>
          <span className={hint}>Діє з</span>
          <input name="valid_from" type="date" className={field} />
        </label>
        <label className={label}>
          <span className={hint}>до</span>
          <input name="valid_to" type="date" className={field} />
        </label>
      </div>
      <label className={`${label} sm:col-span-2 lg:col-span-3`}>
        <span className={hint}>Коментар (наприклад, пункт договору)</span>
        <input name="comment" maxLength={300} className={field} />
      </label>
      <div className="flex items-end gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Додати правило
        </Button>
      </div>
      {state && <p className={`text-sm sm:col-span-2 lg:col-span-4 ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</p>}
    </form>
  );
}
