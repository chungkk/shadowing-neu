import type { ReactNode } from "react";
import { getQuizPref, listQuizExams, quizBookmarks, quizProgress, type QuizModule } from "@/lib/db";
import * as laixe from "@/lib/laixe";
import * as lid from "@/lib/lid";
import { summarize, type QuizStat } from "@/lib/quiz/types";
import { ExamHistory } from "@/components/laixe/ExamHistory";
import { ProgressBar } from "@/components/quiz/QuizParts";
import KpiCard from "../../_components/KpiCard";
import { quizPlace } from "../../_components/LearningFeed";
import SectionCard from "../../_components/SectionCard";
import { ago } from "../format";

type Group = { key: string; title: string; ids: string[]; sub?: Group[] };

function Bar({ ids, stats }: { ids: string[]; stats: Record<string, QuizStat> }) {
  const s = summarize(ids, stats);
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <ProgressBar {...s} />
      </div>
      <span className="w-32 shrink-0 text-right font-mono text-xs text-muted tabular-nums">
        {s.done}/{s.total} · sai {s.wrong}
      </span>
    </div>
  );
}

/** Phạm vi học theo hạng bằng / bang của người đó: các nhóm câu, tổng số câu */
function scopeOf(userId: number, module: QuizModule): { label: string; groups: Group[]; ids: string[] } {
  if (module === "lid") {
    const state = lid.stateFor(userId);
    const chosen = getQuizPref(userId, "lid", "state") !== null;
    const general: Group[] = lid.hasTopics()
      ? lid.CATEGORIES.map((c) => ({ key: c.key, title: c.vi, ids: lid.getSet(c.key)?.ids ?? [] }))
      : [{ key: "general", title: "300 câu chung", ids: lid.generalIds() }];
    const groups = [...general, { key: state.code, title: `Câu riêng của ${state.name}`, ids: lid.stateIds(state.code) }];
    return { label: chosen ? state.name : `${state.name} (mặc định, chưa chọn bang)`, groups, ids: groups.flatMap((g) => g.ids) };
  }
  const cls = laixe.classFor(userId);
  const chosen = getQuizPref(userId, "fuehrerschein", "class") !== null;
  const groups = laixe.learnTree(cls).flatMap((part) =>
    part.themes.map((t) => ({
      key: `${part.key}-${t.id}`,
      title: `${t.vi || t.de}${part.key === "zusatz" ? ` (riêng hạng ${cls})` : ""}`,
      ids: t.ids,
      sub: t.chapters.map((c) => ({ key: c.id, title: c.vi || c.de, ids: c.ids })),
    })),
  );
  return { label: chosen ? `Hạng ${cls}` : `Hạng ${cls} (mặc định, chưa chọn hạng)`, groups, ids: laixe.classQuestionIds(cls) };
}

/** Chi tiết Lái xe / LiD của 1 người: độ phủ theo chủ đề, câu đang sai, lịch sử thi */
export default function QuizDetail({ userId, module, now, actions }: { userId: number; module: QuizModule; now: number; actions?: ReactNode }) {
  const { stats, at } = quizProgress(userId, module);
  const exams = listQuizExams(userId, module);
  const scope = scopeOf(userId, module);
  const marks = quizBookmarks(userId, module).length;
  const all = summarize(scope.ids, stats);
  const inScope = new Set(scope.ids);
  const outside = Object.keys(stats).filter((id) => !inScope.has(id)).length;
  const passed = exams.filter((e) => e.passed).length;
  let last: { qid: string; at: number } | null = null;
  for (const [qid, t] of at) if (!last || t > last.at) last = { qid, at: t };
  const lastAt = Math.max(last?.at ?? 0, exams[0]?.at ?? 0);

  // Câu đang sai trước, rồi tới câu sai nhiều lần
  const wrong = Object.entries(stats)
    .filter(([, s]) => s.wrong > 0)
    .sort(([, a], [, b]) => Number(a.lastOk) - Number(b.lastOk) || b.wrong - a.wrong)
    .slice(0, 20);
  const brief = (id: string) => (module === "lid" ? lid.questionBrief(id) : laixe.questionBrief(id));

  if (!lastAt && !marks) return <p className="card p-4 text-sm text-muted">Chưa làm câu nào · {scope.label}.</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone={module === "lid" ? "lid" : "laixe"} label="Đã làm" value={`${all.done}/${all.total}`} sub={`${scope.label}${outside ? ` · thêm ${outside} câu ngoài phạm vi này` : ""}`} />
        <KpiCard tone="ok" label="Đang đúng" value={all.done ? `${Math.round((all.ok / all.done) * 100)}%` : "—"} sub={`${all.ok} đúng · ${all.wrong} sai`} />
        <KpiCard tone="ink" label="Bài thi thử" value={exams.length} sub={exams.length ? `đậu ${passed} (${Math.round((passed / exams.length) * 100)}%)` : "chưa thi"} />
        <KpiCard tone="muted" label="Câu đánh dấu ⭐" value={marks} />
      </div>

      <SectionCard
        title="Tiến độ theo chủ đề"
        description={lastAt ? `Học gần nhất ${ago(lastAt, now)}${last ? `, ở phần ${quizPlace(module, last.qid)}` : ""}.` : undefined}
        aside={actions}
        flush
      >
        <ul className="divide-y divide-line">
          {scope.groups.map((g) => (
            <li key={g.key} className="px-4 py-3">
              {g.sub ? (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold">{g.title}</summary>
                  <ul className="mt-2 flex flex-col gap-2.5 border-l border-line pl-4">
                    {g.sub.map((c) => (
                      <li key={c.key} className="flex flex-col gap-1">
                        <span className="text-sm">{c.title}</span>
                        <Bar ids={c.ids} stats={stats} />
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className="text-sm font-semibold">{g.title}</p>
              )}
              <div className="mt-1.5">
                <Bar ids={g.ids} stats={stats} />
              </div>
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard title="Câu hay sai" description="Câu lần gần nhất còn sai xếp trước, tối đa 20 câu." flush>
        {wrong.length ? (
          <ul className="divide-y divide-line">
            {wrong.map(([id, s]) => {
              const b = brief(id);
              return (
                <li key={id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{b?.vi || b?.q || id}</p>
                    <p className="text-xs break-words text-muted">
                      {b?.vi ? `${b.q} · ` : ""}
                      {module === "lid" ? lid.questionLabel(id) : id}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`badge ${s.lastOk ? "badge-ok" : "badge-red"}`}>{s.lastOk ? "Đã sửa đúng" : "Đang sai"}</span>
                    <span className="font-mono text-xs text-muted tabular-nums">
                      sai {s.wrong} · đúng {s.correct}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted">Chưa sai câu nào.</p>
        )}
      </SectionCard>

      <SectionCard title="Lịch sử thi thử" aside={<span className="font-mono text-xs text-muted tabular-nums">{exams.length}</span>} flush>
        {exams.length ? <ExamHistory exams={exams} module={module} stateName={(c) => lid.getState(c)?.name ?? c} readOnly /> : <p className="p-4 text-sm text-muted">Chưa thi lần nào.</p>}
      </SectionCard>
    </div>
  );
}
