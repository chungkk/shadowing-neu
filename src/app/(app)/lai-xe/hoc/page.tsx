import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ChevronDown, ListOrdered, Repeat, TriangleAlert } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasStarIcon as Star,
  ChristmasWrongIcon as RotateCcw,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { DEFAULT_CLASS, classQuestionIds, learnTree, prefs, scopeQuestions } from "@/lib/laixe";
import { JsonLd, breadcrumbLd, fmtNum, quizPageMeta } from "@/lib/laixe/seo";
import { OFTEN_WRONG, summarize } from "@/lib/quiz/types";
import { ActionCard, ProgressBar } from "@/components/quiz/QuizParts";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

const B_TREE = learnTree(DEFAULT_CLASS);

export const metadata: Metadata = quizPageMeta({
  path: "/lai-xe/hoc",
  title: "Học lý thuyết lái xe Đức theo chủ đề – Grundstoff & Zusatzstoff",
  description: `Học ${fmtNum(classQuestionIds(DEFAULT_CLASS).length)} câu lý thuyết lái xe Đức hạng B theo ${B_TREE.reduce((n, p) => n + p.themes.length, 0)} chủ đề và từng chương, dịch tiếng Việt, có giải thích, chế độ Đọc lướt và Luyện.`,
});

async function Topics() {
  const { cls } = await prefs();
  const user = await getCurrentUser();
  const stats = user ? quizStats(user.id, "fuehrerschein") : {};
  const ids = classQuestionIds(cls);
  const inClass = new Set(ids);
  const all = summarize(ids, stats);
  const marked = user ? quizBookmarks(user.id, "fuehrerschein").filter((id) => inClass.has(id)).length : 0;
  const tree = learnTree(cls);
  const five = summarize(scopeQuestions("5-diem", cls)?.ids ?? [], stats);
  const often = ids.filter((id) => (stats[id]?.wrong ?? 0) >= OFTEN_WRONG).length;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <ActionCard
          href="/lai-xe/danh-dau"
          icon={Star}
          title="Câu đánh dấu"
          locked={!user}
          disabled={!!user && !marked}
          text={!user ? "Đăng nhập để đánh dấu câu" : marked ? `${marked} câu` : "Bấm ngôi sao ở câu hỏi để đánh dấu"}
        />
        <ActionCard
          href="/lai-xe/cau-sai"
          icon={RotateCcw}
          title="Ôn câu sai"
          locked={!user}
          disabled={!!user && !all.wrong}
          text={!user ? "Đăng nhập để lưu câu sai" : all.wrong ? `${all.wrong} câu đang sai` : "Chưa có câu sai nào"}
        />
        <ActionCard href="/lai-xe/hoc/grund?mode=lesen" icon={BookOpen} title="Đọc lướt đáp án" text="Câu hỏi có sẵn đáp án đúng" />
        <ActionCard
          href="/lai-xe/hoc/tat-ca"
          icon={ListOrdered}
          title="Luyện tất cả"
          text={user && all.done ? `${fmtNum(all.done)}/${fmtNum(all.total)} câu · nhớ câu đang học` : `${fmtNum(all.total)} câu theo thứ tự, nhớ câu đang học`}
        />
        <ActionCard
          href="/lai-xe/hoc/5-diem"
          icon={TriangleAlert}
          title="Câu 5 điểm"
          disabled={!five.total}
          text={
            !five.total
              ? `Hạng ${cls} không có câu 5 điểm`
              : user && five.done
                ? `${five.done}/${five.total} câu đã làm${five.wrong ? ` · ${five.wrong} câu sai` : ""}`
                : `${five.total} câu · sai 2 câu là trượt`
          }
        />
        <ActionCard
          href="/lai-xe/cau-sai?tu=hay-nham"
          icon={Repeat}
          title="Câu hay nhầm"
          locked={!user}
          disabled={!!user && !often}
          text={!user ? "Đăng nhập để gom câu hay nhầm" : often ? `${often} câu sai từ ${OFTEN_WRONG} lần` : `Chưa có câu nào sai từ ${OFTEN_WRONG} lần`}
        />
      </div>

      {/* Học theo chủ đề: phần cơ bản / phần riêng → chủ đề (hàng thu gọn) → chương. Không lồng thẻ: mỗi phần là một danh sách kẻ dòng */}
      {tree.map((part) => {
        const ps = summarize(part.ids, stats);
        return (
          <section key={part.key} className="flex flex-col gap-3" aria-labelledby={`part-${part.key}`}>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <h2 id={`part-${part.key}`} className="section-title">
                  {part.title}
                </h2>
                <p className="text-sm text-muted tabular-nums">
                  {part.subtitle} · {user ? `${fmtNum(ps.done)}/` : ""}
                  {fmtNum(ps.total)} câu · {part.themes.length} chủ đề
                </p>
              </div>
              <div className="flex gap-2 max-sm:w-full">
                <ButtonLink href={`/lai-xe/hoc/${part.key}?mode=lesen`} className="max-sm:flex-1">
                  Đọc cả phần
                </ButtonLink>
                <ButtonLink href={`/lai-xe/hoc/${part.key}`} variant="soft" className="max-sm:flex-1">
                  Luyện cả phần <ArrowRight className="size-4" />
                </ButtonLink>
              </div>
              {user && (
                <div className="w-full">
                  <ProgressBar {...ps} />
                </div>
              )}
            </div>
            <div className="card overflow-hidden p-0">
              {part.themes.map((t) => {
                const ts = summarize(t.ids, stats);
                return (
                  <details key={t.id} className="group border-b border-line last:border-b-0">
                    <summary className="flex min-h-14 cursor-pointer list-none flex-col gap-2 px-4 py-3 transition-colors hover:bg-card-2/60 [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-3">
                        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="font-semibold">{t.vi || t.de}</span> <span className="text-sm text-muted">· {t.de}</span>
                        </span>
                        <span className="badge badge-muted shrink-0 tabular-nums">
                          {user ? `${fmtNum(ts.done)}/` : ""}
                          {fmtNum(ts.total)}
                        </span>
                      </span>
                      {user && (
                        <span className="block pl-7">
                          <ProgressBar {...ts} />
                        </span>
                      )}
                    </summary>
                    <div className="flex flex-col border-t border-line bg-card-2/50">
                      <div className="flex flex-wrap justify-end gap-2 px-4 pt-3 pb-1">
                        <ButtonLink href={`/lai-xe/hoc/${t.id}?mode=lesen`} variant="ghost" size="sm">
                          Đọc cả chủ đề
                        </ButtonLink>
                        <ButtonLink href={`/lai-xe/hoc/${t.id}`} variant="ghost" size="sm" className="text-link">
                          Luyện cả chủ đề <ArrowRight className="size-3.5" />
                        </ButtonLink>
                      </div>
                      <ul className="flex flex-col px-4 pb-2">
                        {t.chapters.map((c) => {
                          const cs = summarize(c.ids, stats);
                          return (
                            <li key={c.id} className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4 sm:pl-7">
                              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                <Link href={`/lai-xe/hoc/${c.id}`} className="flex flex-col underline-offset-2 hover:underline">
                                  <span className="font-semibold">{c.vi || c.de}</span>
                                  <span className="text-xs text-muted">
                                    {c.id} · {c.de}
                                  </span>
                                </Link>
                                {user && <ProgressBar {...cs} />}
                              </div>
                              <span className="flex items-center gap-2">
                                <span className="flex-1 text-xs font-semibold text-muted tabular-nums sm:w-20 sm:flex-none sm:text-right">
                                  {user ? `${fmtNum(cs.done)}/` : ""}
                                  {fmtNum(cs.total)} câu
                                </span>
                                <ButtonLink href={`/lai-xe/hoc/${c.id}?mode=lesen`} size="sm">
                                  Đọc
                                </ButtonLink>
                                <ButtonLink href={`/lai-xe/hoc/${c.id}`} variant="soft" size="sm">
                                  Luyện
                                </ButtonLink>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

export default function Page() {
  return (
    <main className="page" data-sec="laixe">
      <JsonLd data={breadcrumbLd([["Lý thuyết lái xe", "/lai-xe"], ["Học theo chủ đề", "/lai-xe/hoc"]])} />
      <PageHeader sec="laixe" compact icon={BookOpen} title="Học theo chủ đề" sub="Phần cơ bản (Grundstoff) và phần riêng của hạng, chia theo chủ đề và chương. Đọc lướt đáp án hoặc luyện chấm ngay." />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Topics />
      </Suspense>

      {/* Hướng dẫn phân bổ Grundstoff & Zusatzstoff */}
      <section aria-labelledby="lx-hoc-guide" className="card flex flex-col gap-3 p-5 sm:p-6">
        <h2 id="lx-hoc-guide" className="section-title text-base sm:text-lg">
          Nên học phần nào trước để nhanh vững lý thuyết?
        </h2>
        <div className="grid gap-3 text-xs leading-relaxed text-muted sm:grid-cols-2 sm:text-sm">
          <p>
            <b className="text-foreground">Phần cơ bản (Grundstoff):</b> Chiếm 20/30 câu trong đề thi hạng B và dùng chung cho hầu hết các hạng bằng. Hãy tập trung kỹ các chương về <b>quyền ưu tiên (Vorfahrt / rechts vor links)</b>, <b>biển báo giao thông</b>, <b>tốc độ – khoảng cách phanh</b> và <b>tình huống với người đi bộ, trẻ em, xe đạp</b> — đây là nhóm chứa nhiều câu 4–5 điểm nhất.
          </p>
          <p>
            <b className="text-foreground">Phần riêng theo hạng (Zusatzstoff):</b> Chiếm 10/30 câu ở hạng B, xoay quanh kỹ thuật xe, tải trọng, kéo rơ-moóc (<i>Anhänger</i>), giấy tờ đăng kiểm (<i>HU</i>) và cách tính quãng đường phản ứng – phanh (<i>Faustformel</i>). Bạn có thể học chế độ <b>Đọc</b> một lượt trước để nắm quy tắc tính toán, sau đó chuyển sang <b>Luyện</b> chấm ngay.
          </p>
        </div>
      </section>
    </main>
  );
}
