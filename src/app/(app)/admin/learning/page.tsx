import { Suspense } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { learnerRows, learningFeed, PILLAR_LABEL, PILLARS, topLessons, type GermanActivity, type LearnerRow, type Pillar, type QuizActivity } from "@/lib/admin-learning";
import type { QuizModule } from "@/lib/db";
import { getState } from "@/lib/lid";
import Avatar from "@/components/Avatar";
import { AdminSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../_components/AdminPageHeader";
import KpiCard from "../_components/KpiCard";
import LearningFeed, { quizPlace } from "../_components/LearningFeed";
import SectionCard from "../_components/SectionCard";
import { ago, nowMs } from "../users/format";

const DAY = 86_400_000;
const PERIODS = { "1": "24 giờ", "7": "7 ngày", "30": "30 ngày", all: "Tất cả" } as const;
type Period = keyof typeof PERIODS;
const MAX_ROWS = 200;

const fmt = (n: number) => n.toLocaleString("vi-VN");

function GermanCell({ a }: { a: GermanActivity | null }) {
  if (!a) return <span className="text-muted">—</span>;
  const parts = [a.lessons ? `${fmt(a.lessons)} bài` : "", a.words ? `${fmt(a.words)} từ` : "", a.grammar ? `${fmt(a.grammar)} ngữ pháp` : ""].filter(Boolean);
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {a.lastTitle && <span className="line-clamp-2 font-medium text-foreground">{a.lastTitle}</span>}
      <span className="text-xs text-muted tabular-nums">{parts.join(" · ") || "luyện nói / chính tả"}</span>
    </div>
  );
}

function QuizCell({ a, module }: { a: QuizActivity | null; module: QuizModule }) {
  if (!a) return <span className="text-muted">—</span>;
  const pref = a.pref && (module === "lid" ? (getState(a.pref)?.name ?? a.pref) : `Hạng ${a.pref}`);
  const place = quizPlace(module, a.lastQid);
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {(pref || place) && <span className="line-clamp-2 font-medium text-foreground">{[pref, place].filter(Boolean).join(" · ")}</span>}
      <span className="text-xs text-muted tabular-nums">
        {fmt(a.answered)} câu{a.answered ? ` · đúng ${Math.round((a.ok / a.answered) * 100)}%` : ""}
        {a.exams ? ` · thi ${a.exams}, đậu ${a.passed}` : ""}
      </span>
    </div>
  );
}

const Cell = ({ u, p }: { u: LearnerRow; p: Pillar }) =>
  p === "deutsch" ? <GermanCell a={u.deutsch} /> : <QuizCell a={u[p]} module={p === "lid" ? "lid" : "fuehrerschein"} />;

async function Learning({ searchParams }: PageProps<"/admin/learning">) {
  await requireAdmin();
  const sp = await searchParams;
  const period: Period = typeof sp.t === "string" && Object.hasOwn(PERIODS, sp.t) ? (sp.t as Period) : "7";
  const pillar = PILLARS.find((p) => p === sp.p);
  const now = nowMs();
  const since = period === "all" ? 0 : now - Number(period) * DAY;

  const all = learnerRows(since);
  const users = pillar ? all.filter((u) => u[pillar]).sort((a, b) => b[pillar]!.lastAt - a[pillar]!.lastAt) : all;
  const shown = users.slice(0, MAX_ROWS);
  const feed = learningFeed({ pillar, since, limit: 40, now });
  const lessons = !pillar || pillar === "deutsch" ? topLessons(since) : [];

  const href = (over: { t?: Period; p?: Pillar | null }) => {
    const q = new URLSearchParams();
    const t = over.t ?? period;
    const p = over.p === undefined ? pillar : over.p;
    if (t !== "7") q.set("t", t);
    if (p) q.set("p", p);
    const s = q.toString();
    return `/admin/learning${s ? `?${s}` : ""}`;
  };
  const cols = pillar ? [pillar] : PILLARS;
  const inPeriod = period === "all" ? "từ trước tới nay" : `trong ${PERIODS[period]} qua`;

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Người dùng & Cộng đồng" }, { label: "Đang học gì" }]}
        title="Đang học gì"
        description="Từng học viên đang học bài nào, chương nào ở Tiếng Đức, Lái xe và Leben in Deutschland. Chỉ gồm người đã đăng nhập, web và app."
      />

      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="scroll-row flex gap-1.5" role="group" aria-label="Lọc theo mảng học">
          {([null, ...PILLARS] as const).map((p) => (
            <Link key={p ?? "all"} href={href({ p })} className="chip text-xs" aria-current={(pillar ?? null) === p ? "true" : undefined}>
              {p ? PILLAR_LABEL[p] : "Cả 3 mảng"}
            </Link>
          ))}
        </div>
        <div className="scroll-row flex gap-1.5" role="group" aria-label="Khoảng thời gian">
          {(["1", "7", "30", "all"] as const).map((t) => (
            <Link key={t} href={href({ t })} className="chip text-xs" aria-current={t === period ? "true" : undefined}>
              {PERIODS[t]}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="ink" label="Người có học" value={all.length} sub={inPeriod} href={href({ p: null })} />
        <KpiCard tone="de" label="Tiếng Đức" value={all.filter((u) => u.deutsch).length} sub="người học" href={href({ p: "deutsch" })} />
        {(["laixe", "lid"] as const).map((p) => (
          <KpiCard
            key={p}
            tone={p}
            label={PILLAR_LABEL[p]}
            value={all.filter((u) => u[p]).length}
            sub={`người học · ${fmt(all.reduce((n, u) => n + (u[p]?.answered ?? 0), 0))} câu · ${fmt(all.reduce((n, u) => n + (u[p]?.exams ?? 0), 0))} bài thi`}
            href={href({ p })}
          />
        ))}
      </div>

      <SectionCard
        title="Học viên"
        description="Dòng đầu là bài hoặc chương gần nhất, dòng dưới là số lượng trong kỳ. Bấm vào tên để xem chi tiết."
        aside={<span className="font-mono text-xs text-muted tabular-nums">{shown.length < users.length ? `${shown.length}/${users.length}` : users.length}</span>}
        flush
      >
        {shown.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full table-fixed border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-card-2/60 text-xs font-semibold text-muted">
                    <th scope="col" className="w-56 px-4 py-2.5">
                      Học viên
                    </th>
                    {cols.map((p) => (
                      <th key={p} scope="col" className="px-3 py-2.5">
                        {PILLAR_LABEL[p]}
                      </th>
                    ))}
                    <th scope="col" className="w-32 px-4 py-2.5 text-right">
                      Gần nhất
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((u) => (
                    <tr key={u.id} className="align-top transition-colors hover:bg-card-2/40">
                      <td className="px-4 py-3">
                        <Link href={`/admin/users/${u.id}`} className="group flex items-center gap-3">
                          <Avatar user={u} className="size-9 text-sm" />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-foreground group-hover:text-sec-text">{u.name}</span>
                            <span className="block truncate text-xs text-muted">{u.email}</span>
                          </span>
                        </Link>
                      </td>
                      {cols.map((p) => (
                        <td key={p} className="px-3 py-3">
                          <Cell u={u} p={p} />
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right text-xs whitespace-nowrap text-muted">{ago(pillar ? u[pillar]!.lastAt : u.lastAt, now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {shown.map((u) => (
                <li key={u.id} className="flex flex-col gap-2.5 p-4 text-sm">
                  <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3">
                    <Avatar user={u} className="size-9 text-sm" />
                    <span className="min-w-0 flex-1 truncate font-semibold">{u.name}</span>
                    <span className="shrink-0 text-xs text-muted">{ago(pillar ? u[pillar]!.lastAt : u.lastAt, now)}</span>
                  </Link>
                  <dl className="flex flex-col gap-2">
                    {cols
                      .filter((p) => u[p])
                      .map((p) => (
                        <div key={p}>
                          <dt className="text-xs font-semibold text-muted">{PILLAR_LABEL[p]}</dt>
                          <dd>
                            <Cell u={u} p={p} />
                          </dd>
                        </div>
                      ))}
                  </dl>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="empty">
            <span className="icon-bubble tint-muted">
              <GraduationCap className="size-5" aria-hidden />
            </span>
            <p>Không có ai học {inPeriod}.</p>
          </div>
        )}
      </SectionCard>

      <div className={`grid grid-cols-1 gap-4 ${lessons.length ? "xl:grid-cols-3" : ""}`}>
        <SectionCard className={lessons.length ? "xl:col-span-2" : ""} title="Nhật ký học" description="Gom theo ngày, mới nhất trước." flush>
          <LearningFeed items={feed} now={now} showUser />
        </SectionCard>
        {lessons.length > 0 && (
          <SectionCard className="self-start" title="Bài nhiều người học" description={`Số học viên mở bài ${inPeriod}.`} flush>
            <ol className="divide-y divide-line">
              {lessons.map((l) => (
                <li key={l.source} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                  <Link href={l.source} className="line-clamp-2 min-w-0 flex-1 font-medium hover:text-sec-text hover:underline">
                    {l.title || l.source}
                  </Link>
                  <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{l.learners} người</span>
                </li>
              ))}
            </ol>
          </SectionCard>
        )}
      </div>
    </>
  );
}

export default function LearningPage(props: PageProps<"/admin/learning">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Learning {...props} />
    </Suspense>
  );
}
