import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Danh sách hỏi đáp thu gọn ở cuối trang: chỉ hiện câu hỏi, bấm mới mở câu trả lời.
 * Mọi phần giải thích dài của trang để ở đây thay vì bày sẵn (chữ vẫn nằm trong HTML cho máy tìm kiếm).
 */
export default function InfoList({ id, title = "Câu hỏi thường gặp", items }: { id: string; title?: string; items: { q: string; a: ReactNode }[] }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 pt-4 sm:pt-8">
      <h2 id={id} className="section-title">
        {title}
      </h2>
      <div className="flex flex-col">
        {items.map((f) => (
          <details key={f.q} className="quiz-faq group">
            <summary>
              <h3 className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold">{f.q}</h3>
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <p className="text-[0.9375rem] leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
