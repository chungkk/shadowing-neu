/** Nhãn cấp độ CEFR A1–C2: phân biệt rõ 3 nhóm (A xanh lá · B đen/trắng đơn sắc · C tím) */
const COLORS: Record<string, string> = {
  A: "border border-ok/25 bg-ok-soft text-ok-text",
  B: "border border-foreground/20 bg-card-2 text-foreground",
  C: "border border-grape/25 bg-grape-soft text-grape-text",
};

export default function LevelBadge({ level, className = "" }: { level: string; className?: string }) {
  return (
    <span className={`badge font-bold tabular-nums ${COLORS[level[0]] ?? COLORS.A} ${className}`}>
      {level}
    </span>
  );
}
