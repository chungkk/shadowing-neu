import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** Số câu hiện sẵn; phần còn lại gom sau nút "Xem thêm" để FAQ không chiếm nửa trang */
const VISIBLE = 3;

type Item = { q: string; a: ReactNode };

function Faq({ f }: { f: Item }) {
  return (
    <details className="quiz-faq group">
      <summary>
        <h3 className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-semibold">{f.q}</h3>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <p className="text-[0.9375rem] leading-relaxed text-muted">{f.a}</p>
    </details>
  );
}

/**
 * Danh sách hỏi đáp thu gọn ở cuối trang: chỉ hiện câu hỏi, bấm mới mở câu trả lời.
 * Mọi phần giải thích dài của trang để ở đây thay vì bày sẵn (chữ vẫn nằm trong HTML cho máy tìm kiếm).
 * Chỉ hiện 3 câu đầu; các câu sau nằm trong khối "Xem thêm" (vẫn có trong HTML).
 */
export default function InfoList({ id, title = "Câu hỏi thường gặp", items }: { id: string; title?: string; items: Item[] }) {
  const head = items.slice(0, VISIBLE);
  const rest = items.slice(VISIBLE);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 pt-4 sm:pt-8">
      <h2 id={id} className="section-title">
        {title}
      </h2>
      <div className="card flex flex-col px-5 pt-1 pb-2">
        {head.map((f) => (
          <Faq key={f.q} f={f} />
        ))}
        {rest.length > 0 && (
          <details className="info-more group/more">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 pt-3 text-sm font-semibold text-accent-text [&::-webkit-details-marker]:hidden">
              <span className="group-open/more:hidden">Xem thêm {rest.length} câu hỏi</span>
              <span className="hidden group-open/more:inline">Thu gọn</span>
              <ChevronDown className="size-4 transition-transform group-open/more:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <div className="flex flex-col">
              {rest.map((f) => (
                <Faq key={f.q} f={f} />
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
