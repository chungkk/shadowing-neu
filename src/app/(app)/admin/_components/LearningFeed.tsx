import Link from "next/link";
import { getDeck } from "@/lib/decks";
import { getGrammarLesson } from "@/lib/grammar";
import * as laixe from "@/lib/laixe";
import * as lid from "@/lib/lid";
import { PILLAR_LABEL, type FeedItem, type Pillar } from "@/lib/admin-learning";
import type { QuizModule } from "@/lib/db";
import { ago, dateTime } from "../users/format";

const PILLAR_BADGE: Record<Pillar, string> = { deutsch: "badge-muted", laixe: "badge-gold", lid: "badge-coral" };

/** Câu này thuộc phần nào: chương Lái xe · chủ đề / bang LiD */
export function quizPlace(module: QuizModule, qid: string | null): string {
  if (!qid) return "";
  if (module === "lid") {
    const b = lid.questionBrief(qid);
    if (!b) return "";
    const topic = lid.CATEGORIES.find((c) => c.key === b.topic);
    return topic ? topic.vi : lid.questionLabel(qid);
  }
  const b = laixe.questionBrief(qid);
  if (!b) return "";
  const c = laixe.chapterName(b.chapter);
  return c.vi || c.de;
}

function describe(i: FeedItem): { text: string; href?: string; detail: string } {
  switch (i.kind) {
    case "lesson": {
      const parts = [i.heard ? `nghe ${i.heard} câu` : "", i.dict ? `chép ${i.dict} câu` : ""].filter(Boolean);
      return { text: i.title, href: i.source, detail: parts.join(" · ") || "mở bài" };
    }
    case "review":
      return { text: "Ôn từ vựng", detail: `${i.n} lượt` };
    case "deck":
      return { text: `Bộ từ ${getDeck(i.deck)?.title ?? i.deck}`, detail: `${i.n} từ` };
    case "grammar":
      return { text: `Ngữ pháp: ${getGrammarLesson(i.slug)?.title ?? i.slug}`, detail: i.total ? `đúng ${i.best}/${i.total}` : i.done ? "đánh dấu đã xong" : "chưa xong" };
    case "quiz":
      return { text: `Trả lời ${i.n} câu`, detail: [`đúng ${i.ok}/${i.n}`, quizPlace(i.module, i.lastQid)].filter(Boolean).join(" · ") };
    case "exam": {
      const name = i.module === "lid" ? `Thi thử · ${lid.getState(i.cls)?.name ?? i.cls}` : i.exam === "bogen" ? `Đề mẫu ${i.ref}` : `Thi thử hạng ${i.cls}`;
      return { text: name, detail: `đúng ${i.correct}/${i.total}` };
    }
  }
}

/** Nhật ký học: gom theo ngày, mới nhất trước. showUser: thêm tên người học (trang chung) */
export default function LearningFeed({ items, now, showUser = false }: { items: FeedItem[]; now: number; showUser?: boolean }) {
  if (!items.length) return <p className="p-4 text-sm text-muted">Chưa có hoạt động nào.</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((i, n) => {
        const d = describe(i);
        return (
          <li key={n} className="flex items-start gap-3 px-4 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                {showUser && (
                  <Link href={`/admin/users/${i.userId}`} className="font-semibold hover:text-sec-text hover:underline">
                    {i.userName}
                  </Link>
                )}
                <span className={`badge ${PILLAR_BADGE[i.pillar]}`}>{PILLAR_LABEL[i.pillar]}</span>
                {i.kind === "exam" && <span className={`badge ${i.passed ? "badge-ok" : "badge-red"}`}>{i.passed ? "Đậu" : "Trượt"}</span>}
              </p>
              <p className="mt-0.5 break-words">
                {d.href ? (
                  <Link href={d.href} className="font-medium hover:text-sec-text hover:underline">
                    {d.text}
                  </Link>
                ) : (
                  <span className="font-medium">{d.text}</span>
                )}
                {d.detail && <span className="text-muted"> · {d.detail}</span>}
              </p>
            </div>
            <time dateTime={new Date(i.at).toISOString()} title={dateTime(i.at)} className="shrink-0 pt-0.5 text-xs whitespace-nowrap text-muted">
              {ago(i.at, now)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
