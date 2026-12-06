"use client";

import { useActionState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createCalligrapher } from "@/app/admin/actions";

export function CreateCalligrapherForm({ styles }: { styles: { code: string; title: string }[] }) {
  const [state, action, pending] = useActionState(createCalligrapher, null);

  return (
    <form action={action} className="space-y-4 rounded-xl border bg-card p-6">
      <h2 className="font-medium">Новий каліграф</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="fullName">Імʼя та прізвище</Label>
          <Input id="fullName" name="fullName" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email для входу</Label>
          <Input id="email" name="email" type="email" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Телефон</Label>
          <Input id="phone" name="phone" type="tel" placeholder="+380XXXXXXXXX" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">Місто</Label>
          <Input id="city" name="city" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="capacity">Листівок на день</Label>
          <Input id="capacity" name="capacity" type="number" defaultValue={15} min={1} max={500} />
        </div>
        <label className="flex items-center gap-2 self-end pb-3 text-sm">
          <input type="checkbox" name="qaRequired" defaultChecked className="size-4" /> Обовʼязкова перевірка фото
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Стилі</legend>
        <div className="flex flex-wrap gap-3">
          {styles.map((s) => (
            <label key={s.code} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="styles" value={s.code} className="size-4" /> {s.title}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Створити
      </Button>

      {state && !state.ok && <p className="text-sm text-destructive">{state.message}</p>}
      {state?.ok && state.password && (
        <div className="rounded-lg border border-success/40 bg-success/10 p-4 text-sm">
          <p className="font-medium">Каліграфа створено. Дані для входу показано один раз:</p>
          <p className="mt-2">
            Email: <span className="font-mono">{state.email}</span>
          </p>
          <p>
            Тимчасовий пароль: <span className="font-mono">{state.password}</span>
          </p>
          <p className="mt-2 text-muted-foreground">Передайте їх майстру особисто, не в публічних чатах.</p>
        </div>
      )}
    </form>
  );
}
