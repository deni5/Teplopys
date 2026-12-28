"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

/** Підписана форма переходу на сторінку оплати провайдера; відправляється автоматично. */
export function AutoSubmitForm({ action, fields }: { action: string; fields: Record<string, string> }) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.submit();
  }, []);
  return (
    <form ref={ref} method="post" action={action} acceptCharset="utf-8" className="mt-8">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" size="lg" className="w-full">
        Перейти до оплати
      </Button>
    </form>
  );
}
