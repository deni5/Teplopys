export const ORDER_STATUS_LABEL: Record<string, string> = {
  new: "Нове",
  awaiting_text: "Чекає текст",
  paid: "Оплачено",
  assigned: "Призначено",
  in_progress: "У роботі",
  qa_review: "Перевірка фото",
  photo_ready: "Фото схвалено",
  ready_to_ship: "Готово до відправки",
  shipped: "Відправлено",
  delivered: "Доставлено",
  cancelled: "Скасовано",
};

export const ORDER_STATUS_VARIANT: Record<string, "default" | "accent" | "success" | "warning" | "destructive" | "outline"> = {
  new: "outline",
  awaiting_text: "warning",
  paid: "accent",
  assigned: "default",
  in_progress: "default",
  qa_review: "warning",
  photo_ready: "success",
  ready_to_ship: "success",
  shipped: "success",
  delivered: "success",
  cancelled: "destructive",
};

export const WAX_LABEL: Record<string, string> = {
  red: "червоний",
  gold: "золотий",
  emerald: "смарагдовий",
  navy: "синій",
};

/** Скільки лишилось до дедлайну SLA, людською мовою. */
export function slaLeft(deadlineIso: string, now = Date.now()) {
  const ms = new Date(deadlineIso).getTime() - now;
  const overdue = ms < 0;
  const mins = Math.round(Math.abs(ms) / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const text = h > 0 ? `${h} год ${m} хв` : `${m} хв`;
  return { overdue, urgent: !overdue && ms < 6 * 3600_000, text: overdue ? `прострочено на ${text}` : `лишилось ${text}` };
}
