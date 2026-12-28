"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createTelegramLink, sendTestNotification, type LinkResult } from "@/app/admin/notifications/actions";

export function TelegramConnect() {
  const [result, setResult] = useState<LinkResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} onClick={() => start(async () => setResult(await createTelegramLink()))}>
          Отримати посилання підключення
        </Button>
        <Button variant="outline" disabled={pending} onClick={() => start(async () => setResult(await sendTestNotification()))}>
          Надіслати тестове повідомлення
        </Button>
      </div>
      {result && (
        <div className={`rounded-lg px-4 py-3 text-sm ${result.ok ? "bg-success/10" : "bg-destructive/10 text-destructive"}`}>
          <p>{result.message}</p>
          {result.link && (
            <p className="mt-2 break-all">
              <a href={result.link} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
                {result.link}
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
