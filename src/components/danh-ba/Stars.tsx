import { Star } from "lucide-react";

/** Hiển thị số sao (làm tròn nửa sao xuống sao nguyên gần nhất) */
export default function Stars({ value, size = "md" }: { value: number; size?: "sm" | "md" }) {
  const full = Math.round(value);
  const cls = size === "sm" ? "size-3.5" : "size-4";
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${cls} ${i <= full ? "fill-gold text-gold" : "text-border"}`} aria-hidden />
      ))}
    </span>
  );
}
