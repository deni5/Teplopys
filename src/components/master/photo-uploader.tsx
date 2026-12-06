"use client";

import { useRef, useState } from "react";
import { Camera, Check, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

/** Стискає фото до ~2 Мп JPEG на пристрої, щоб завантаження тривало секунди. */
async function compress(file: File, maxSide = 1800): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.86));
}

export function PhotoUploader({
  token,
  variant = "phone",
  onDone,
}: {
  token: string;
  variant?: "phone" | "desktop";
  onDone?: (status: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handle(file: File) {
    setState("uploading");
    setMessage(null);
    try {
      const blob = await compress(file);
      const prep = await fetch(`/api/bridge/${token}/upload-url`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contentType: "image/jpeg" }),
      }).then((r) => r.json());
      if (!prep.path) throw new Error(prep.error ?? "Посилання недійсне");

      const supabase = createSupabaseBrowserClient();
      const up = await supabase.storage.from("qa-photos").uploadToSignedUrl(prep.path, prep.token, blob, { contentType: "image/jpeg" });
      if (up.error) throw new Error("Не вдалося завантажити фото");

      const done = await fetch(`/api/bridge/${token}/complete`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: prep.path }),
      }).then((r) => r.json());
      if (!done.status) throw new Error(done.error ?? "Фото не прийнято");

      setState("done");
      setMessage(done.status === "qa_review" ? "Фото надіслано на перевірку" : "Фото прийнято");
      onDone?.(done.status);
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : "Помилка завантаження");
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={variant === "phone" ? "environment" : undefined}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handle(f);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        size={variant === "phone" ? "lg" : "default"}
        variant={variant === "phone" ? "default" : "outline"}
        className={variant === "phone" ? "h-16 w-full text-base" : undefined}
        disabled={state === "uploading"}
        onClick={() => input.current?.click()}
      >
        {state === "uploading" ? <Loader2 className="animate-spin" /> : state === "done" ? <Check /> : variant === "phone" ? <Camera /> : <Upload />}
        {state === "uploading" ? "Завантаження…" : state === "done" ? "Зробити інше фото" : variant === "phone" ? "Сфотографувати листівку" : "Завантажити з комп'ютера"}
      </Button>
      {message && <p className={state === "error" ? "text-sm text-destructive" : "text-sm text-success"}>{message}</p>}
    </div>
  );
}
