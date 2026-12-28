"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, Check, Loader2, Maximize2, PackageCheck, Printer, Truck, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PhotoUploader } from "@/components/master/photo-uploader";
import { WAX_LABEL } from "@/lib/status";
import { cn } from "@/lib/utils";

type Order = {
  id: string;
  order_number: number;
  status: string;
  media_title: string | null;
  design_title?: string | null;
  style_title: string | null;
  tool_name: string | null;
  wax_seal_color: string | null;
  card_text: string | null;
  special_notes: string | null;
  recipient_name: string | null;
  delivery_city_name: string | null;
  is_sandbox: boolean;
};

const STEPS = ["Підготовка", "Письмо", "Фото", "Відправка"] as const;

function stepFor(status: string) {
  if (status === "assigned") return 0;
  if (status === "in_progress") return 1;
  if (status === "qa_review") return 2;
  return 3;
}

/** Рядки для письма: за переносами, а якщо їх немає - за реченнями. */
function toLines(text: string) {
  const byNewline = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (byNewline.length > 1) return byNewline;
  return text.split(/(?<=[.!?…])\s+/).map((l) => l.trim()).filter(Boolean);
}

async function call(id: string, action: string) {
  const res = await fetch(`/api/master/orders/${id}/${action}`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Помилка");
  return data;
}

export function Conveyor({ order, initialPhotoUrl, initialTtn }: { order: Order; initialPhotoUrl: string | null; initialTtn: string | null }) {
  const [status, setStatus] = useState(order.status);
  const [step, setStep] = useState(stepFor(order.status));
  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const [ttn, setTtn] = useState(initialTtn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка");
    } finally {
      setBusy(false);
    }
  }, []);

  // Опитування стану, поки чекаємо фото або перевірку (QR-міст з телефона).
  useEffect(() => {
    if (step !== 2) return;
    let prev = status;
    const t = setInterval(async () => {
      const r = await fetch(`/api/master/orders/${order.id}/state`).then((x) => x.json()).catch(() => null);
      if (!r?.status) return;
      setPhotoUrl(r.photoUrl);
      if (r.status !== prev) {
        if (prev === "qa_review" && r.status === "in_progress") setNotice("Фото повернуто на доопрацювання. Перепишіть листівку або зробіть чіткіше фото.");
        prev = r.status;
        setStatus(r.status);
        if (r.status === "photo_ready") setStep(3);
      }
    }, 2000);
    return () => clearInterval(t);
  }, [step, status, order.id]);

  const wax = order.wax_seal_color ? WAX_LABEL[order.wax_seal_color] ?? order.wax_seal_color : null;

  return (
    <div>
      <div className="flex items-center gap-3">
        <Link href="/master" className="text-muted-foreground hover:text-foreground" aria-label="До черги">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-xl font-semibold">Замовлення №{order.order_number}</h1>
        {order.is_sandbox && <Badge variant="warning">sandbox</Badge>}
      </div>

      <ol className="mt-6 grid grid-cols-4 gap-2 text-xs">
        {STEPS.map((s, i) => (
          <li key={s} className="space-y-2">
            <div className={cn("h-1 rounded-full", i <= step ? "bg-foreground" : "bg-border")} />
            <span className={i === step ? "font-medium" : "text-muted-foreground"}>{s}</span>
          </li>
        ))}
      </ol>

      {notice && <p className="mt-6 rounded-lg bg-warning/15 px-4 py-3 text-sm">{notice}</p>}
      {error && (
        <p role="alert" className="mt-6 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-8">
        {step === 0 && (
          <section className="space-y-6">
            <div className="rounded-xl border bg-card p-8">
              <p className="text-sm text-muted-foreground">Візьміть</p>
              <ul className="mt-4 space-y-3 text-2xl font-medium">
                <li>{order.design_title ? `${order.media_title}, дизайн «${order.design_title}»` : order.media_title}</li>
                <li>{order.tool_name}</li>
                <li>{wax ? `Конверт і сургуч: ${wax}` : "Конверт без сургучу"}</li>
              </ul>
              {order.special_notes && <p className="mt-6 rounded-lg bg-muted p-3 text-sm">Побажання: {order.special_notes}</p>}
            </div>
            <Button size="lg" disabled={busy} onClick={() => run(async () => {
              const r = await call(order.id, "start");
              setStatus(r.status);
              setStep(1);
            })}>
              {busy && <Loader2 className="animate-spin" />} Почати писати
            </Button>
          </section>
        )}

        {step === 1 && <WritingStep text={order.card_text ?? ""} styleTitle={order.style_title} onDone={() => setStep(2)} />}

        {step === 2 && (
          <PhotoStep orderId={order.id} status={status} photoUrl={photoUrl} onPhotoStatus={(s) => {
            setStatus(s);
            if (s === "photo_ready") setStep(3);
          }} />
        )}

        {step === 3 && (
          <section className="space-y-6">
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="Фото готової листівки" className="max-h-72 rounded-xl border bg-muted object-contain" />
            )}
            {status === "photo_ready" && (
              <div className="rounded-xl border bg-card p-6">
                <p className="font-medium">Листівка готова</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Натисніть, коли листівка в конверті: спишемо бланк, нарахуємо гонорар і створимо ТТН.
                </p>
                <Button className="mt-4" size="lg" disabled={busy} onClick={() => run(async () => {
                  const r = await call(order.id, "ready");
                  setStatus(r.status);
                  setTtn(r.ttn);
                })}>
                  {busy ? <Loader2 className="animate-spin" /> : <PackageCheck />} Готово до відправки
                </Button>
              </div>
            )}
            {status === "ready_to_ship" && (
              <div className="rounded-xl border bg-card p-6">
                <p className="text-sm text-muted-foreground">ТТН (тестова)</p>
                <p className="mt-1 font-mono text-2xl tabular-nums">{ttn ?? "-"}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {ttn ? (
                    <Button asChild variant="outline">
                      <a href={`/print/label/${order.id}`} target="_blank" rel="noopener">
                        <Printer /> Друкувати наліпку 100×100
                      </a>
                    </Button>
                  ) : (
                    <Button variant="outline" disabled={busy} onClick={() => run(async () => {
                      const r = await call(order.id, "ready");
                      setTtn(r.ttn);
                    })}>
                      Створити ТТН ще раз
                    </Button>
                  )}
                  <Button disabled={busy || !ttn} onClick={() => run(async () => {
                    const r = await call(order.id, "ship");
                    setStatus(r.status);
                  })}>
                    {busy ? <Loader2 className="animate-spin" /> : <Truck />} Передано на пошту
                  </Button>
                </div>
              </div>
            )}
            {status === "shipped" && (
              <div className="rounded-xl border bg-card p-6">
                <Badge variant="success"><Check className="size-3" /> Відправлено</Badge>
                <p className="mt-3 text-sm text-muted-foreground">ТТН {ttn}. Дякуємо! Замовлення зникне з черги.</p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/master">До черги</Link>
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function WritingStep({ text, styleTitle, onDone }: { text: string; styleTitle: string | null; onDone: () => void }) {
  const lines = useMemo(() => toLines(text), [text]);
  const [current, setCurrent] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, button")) return;
      if (e.code === "Space" || e.code === "ArrowDown" || e.code === "PageDown") {
        e.preventDefault();
        setCurrent((c) => Math.min(c + 1, lines.length - 1));
      } else if (e.code === "ArrowUp" || e.code === "PageUp") {
        e.preventDefault();
        setCurrent((c) => Math.max(c - 1, 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lines.length]);

  function speak() {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "uk-UA";
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{styleTitle} · пробіл або ↓ - наступний рядок, ↑ - попередній</span>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={speak}>
            <Volume2 /> Прочитати вголос
          </Button>
          <Button variant="ghost" size="sm" onClick={() => box.current?.requestFullscreen?.()}>
            <Maximize2 /> На весь екран
          </Button>
        </div>
      </div>

      <div ref={box} className="rounded-xl border bg-card p-8 md:p-12 [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:bg-background">
        {lines.map((line, i) => (
          <p
            key={i}
            onClick={() => setCurrent(i)}
            className={cn(
              "cursor-pointer rounded-lg px-3 py-2 text-3xl leading-snug transition-colors md:text-4xl",
              i === current ? "bg-accent/10 text-foreground" : i < current ? "text-muted-foreground/60" : "text-muted-foreground",
            )}
          >
            {line}
          </p>
        ))}
      </div>

      <Button size="lg" onClick={onDone}>
        <Check /> Написано - сфотографувати
      </Button>
    </section>
  );
}

function PhotoStep({
  orderId,
  status,
  photoUrl,
  onPhotoStatus,
}: {
  orderId: string;
  status: string;
  photoUrl: string | null;
  onPhotoStatus: (s: string) => void;
}) {
  const [bridge, setBridge] = useState<{ url: string; path: string; expiresAt: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const createBridge = useCallback(async () => {
    setError(null);
    try {
      const r = await call(orderId, "bridge");
      setBridge(r);
      setQr(await QRCode.toDataURL(r.url, { margin: 1, width: 480, errorCorrectionLevel: "M" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка");
    }
  }, [orderId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- одноразове створення посилання при відкритті кроку
    if (status !== "qa_review") createBridge();
  }, [createBridge, status]);

  const token = bridge?.path.split("/").pop();

  if (status === "qa_review") {
    return (
      <section className="space-y-4">
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="Фото листівки" className="max-h-80 rounded-xl border bg-muted object-contain" />
        )}
        <div className="flex items-center gap-3 rounded-xl border bg-card p-5 text-sm">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          Фото на перевірці у куратора. Сторінка оновиться сама.
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-8 md:grid-cols-[auto_1fr] md:items-start">
      <div className="rounded-xl border bg-card p-4">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR-код для телефона" className="size-60" />
        ) : (
          <div className="size-60 animate-pulse rounded-lg bg-muted" />
        )}
      </div>
      <div className="space-y-4">
        <h2 className="text-lg font-medium">Наведіть камеру телефона на QR-код</h2>
        <p className="text-sm text-muted-foreground">
          Відкриється сторінка для фото, без входу й без додатків. Знімок зʼявиться тут за кілька секунд. Посилання діє 15 хвилин.
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button variant="ghost" size="sm" onClick={createBridge}>
          Оновити QR-код
        </Button>
        {token && (
          <div className="border-t pt-4">
            <p className="mb-2 text-sm text-muted-foreground">Або завантажте фото з компʼютера:</p>
            <PhotoUploader token={token} variant="desktop" onDone={onPhotoStatus} />
          </div>
        )}
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="Останнє фото" className="max-h-48 rounded-lg border bg-muted object-contain" />
        )}
      </div>
    </section>
  );
}
