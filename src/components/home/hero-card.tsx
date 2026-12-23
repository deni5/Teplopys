"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Image from "next/image";

/* Межі смуг (у % висоти фото): кожна смуга приблизно один рядок листівки. */
const BAND_EDGES = [0, 14.5, 19.9, 25.4, 30.8, 36.3, 41.8, 47.2, 52.7, 58.1, 63.6, 69.1, 74.5, 100];

/**
 * Фото листівки, рядки якої проявляються зліва направо, ніби їх пишуть.
 * Анімація стартує лише після завантаження фото, щоб її не пропустити.
 * Смуги трохи перекриваються, щоб на стиках не було світлих ліній.
 */
export function HeroCard({ src, label }: { src: string; label: string }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className="relative aspect-[4/3] -rotate-[1.5deg] overflow-hidden rounded-[3px] bg-[#efeeec] shadow-[0_1px_1px_rgb(29_26_51/0.08),0_24px_48px_-20px_rgb(29_26_51/0.35)]"
      role="img"
      aria-label={label}
      data-ready={ready || undefined}
    >
      {BAND_EDGES.slice(0, -1).map((top, i) => (
        <Image
          key={top}
          src={src}
          alt=""
          fill
          priority={i === 0}
          sizes="(min-width: 768px) 640px, 100vw"
          onLoad={i === 0 ? () => setReady(true) : undefined}
          className="write-band object-cover"
          style={
            {
              "--t": `${Math.max(top - 0.6, 0)}%`,
              "--b": `${100 - BAND_EDGES[i + 1]}%`,
              "--d": `${0.2 + i * 0.38}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
