import { Gift, Mail, Stamp } from "lucide-react";
import { cn } from "@/lib/utils";

/** Фото товару або охайна заглушка за категорією, поки фото немає. */
export function ProductImage({
  src,
  alt,
  category,
  className,
}: {
  src: string | null;
  alt: string;
  category: string | null;
  className?: string;
}) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn("aspect-[4/5] w-full rounded-xl bg-muted object-cover", className)} loading="lazy" />;
  }
  const Icon = category === "gifts" ? Gift : category === "envelopes-wax" ? Stamp : Mail;
  return (
    <div className={cn("flex aspect-[4/5] w-full items-center justify-center rounded-xl bg-muted", className)} role="img" aria-label={alt}>
      <Icon className="size-10 text-muted-foreground/50" strokeWidth={1} />
    </div>
  );
}
