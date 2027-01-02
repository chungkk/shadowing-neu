import { Suspense } from "react";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { preparePolish } from "@/lib/lesson-polish";
import { newLessons, type AddingStep, type NewLesson } from "@/lib/lesson-adding";
import { lessonPath } from "@/lib/slug";
import type { SubFix } from "@/lib/sub-check";
import { formatTime } from "@/lib/subtitles";
import LevelBadge from "@/components/LevelBadge";
import { AdminSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";
import AdminPageHeader from "../_components/AdminPageHeader";
import SectionCard from "../_components/SectionCard";
import { ago, nowMs } from "../users/format";
import { AutoRefresh, ShowNow } from "./Live";

const STEP: Record<AddingStep, string> = {
  listen: "Bước 1/3 · Đang nghe cả bài",
  fix: "Bước 2/3 · Đang so các bản nghe và sửa chữ",
  time: "Bước 3/3 · Đang canh giờ từng từ",
};
const minutes = (ms: number) => (ms < 60_000 ? "dưới 1 phút" : ms < 3600_000 ? `${Math.round(ms / 60_000)} phút` : `${Math.floor(ms / 3600_000)} giờ ${Math.round((ms % 3600_000) / 60_000)} phút`);

/** Trạng thái cuối: nhãn + điều admin cần biết */
function outcome(l: NewLesson): { label: string; tone: string; note: string } {
  if (l.result === "cancelled" || !l.published) return { label: "Bản nháp", tone: "badge-muted", note: "" };
  const label = "Đã hiện";
  if (l.result === "error") return { label, tone: "badge-red", note: `Không hoàn thiện được, bài hiện với phụ đề gốc. ${l.align?.reason ?? ""}` };
  if (l.result === "timeout" && l.align?.status !== "done") return { label, tone: "badge-red", note: "Chờ quá 3 giờ nên bài hiện với phụ đề gốc. Máy vẫn sửa tiếp, xong sẽ tự thay." };
  if (l.result === "manual" && l.align?.status !== "done") return { label, tone: "badge-gold", note: "Bạn đã cho hiện sớm. Máy vẫn sửa tiếp, xong sẽ tự thay." };
  if (l.align?.status === "skipped") return { label, tone: "badge-gold", note: `Giữ giờ gốc của phụ đề: ${l.align.reason}` };
  if (l.polishFailed) return { label, tone: "badge-gold", note: "Đã canh giờ nhưng không sửa được chữ. Nên xem lại phụ đề." };
  return { label, tone: "badge-ok", note: "" };
}

function Changes({ title, list, open = false }: { title: string; list: SubFix[]; open?: boolean }) {
  if (!list.length) return null;
  return (
    <details open={open}>
      <summary className="cursor-pointer text-sm font-semibold text-foreground">
        {title} ({list.length})
      </summary>
      <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto text-sm text-muted">
        {list.map((f, i) => (
          <li key={i}>
            <span className="tabular-nums">{formatTime(f.time)}</span> · {f.heard} → <b className="text-foreground">{f.now}</b>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Title({ l }: { l: NewLesson }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-full">
      <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
        <LevelBadge level={l.level} />
        <span className="min-w-0 break-words">{l.title}</span>
      </p>
      <p className="text-xs text-muted">
        #{l.id}
        {l.channel ? ` · ${l.channel}` : ""}
        {l.owners > 0 ? ` · ${l.owners} người đã tự thêm video này` : ""}
      </p>
    </div>
  );
}

function Report({ l, now }: { l: NewLesson; now: number }) {
  const o = outcome(l);
  const c = l.report?.check;
  const facts = [
    c && l.report?.note !== "human" ? `sửa ${c.fixes.length} chỗ` : "",
    l.report?.note === "human" ? "phụ đề người làm, không tự sửa" : "",
    c ? `${c.doubts.length} chỗ chưa chắc` : "",
    l.report?.marks ? `chỉnh dấu câu / chữ hoa ở ${l.report.marks} từ` : "",
    l.align?.status === "done" && l.align.good !== null ? `khớp giờ ${Math.round(l.align.good * 100)}% số từ` : "",
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-2.5 px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <Title l={l} />
        <span className={`badge ${o.tone}`}>{o.label}</span>
        <div className="flex gap-1.5">
          <ButtonLink href={lessonPath(l.slug)} variant="ghost" size="sm">
            Xem
          </ButtonLink>
          <ButtonLink href={`/admin/${l.id}?back=${encodeURIComponent("/admin/new-lessons")}`} size="sm">
            Sửa
          </ButtonLink>
        </div>
      </div>
      <p className="text-sm text-muted">
        {ago(l.endedAt ?? l.startedAt, now)}
        {l.endedAt && l.result !== "cancelled" ? ` · chờ ${minutes(l.endedAt - l.startedAt)}` : ""}
        {facts.length ? ` · ${facts.join(" · ")}` : ""}
      </p>
      {o.note && <p className="alert alert-warn text-sm">{o.note}</p>}
      {c && <Changes title="Chưa chắc, nên nghe lại" list={c.doubts} />}
      {c && <Changes title="Đã tự sửa" list={c.fixes} />}
    </li>
  );
}

async function NewLessons() {
  await requireAdmin("/admin/new-lessons");
  preparePolish();
  const now = nowMs();
  const all = newLessons();
  const adding = all.filter((l) => l.adding);
  const done = all.filter((l) => !l.adding);
  return (
    <>
      {adding.length > 0 && <AutoRefresh />}
      <AdminPageHeader
        crumbs={[{ label: "Nội dung học tập" }, { label: "Bài mới thêm" }]}
        title="Bài mới thêm"
        description="Bài mới được ẩn trong lúc các máy nghe, sửa phụ đề và canh giờ. Xong thì bài tự hiện với người học và có báo cáo ở đây."
        actions={
          <ButtonLink href="/admin/new" variant="primary" size="sm">
            <Plus className="size-4" aria-hidden /> Bài học mới
          </ButtonLink>
        }
      />
      <SectionCard title={`Đang thêm (${adding.length})`} description="Làm lần lượt từng bài. Quá 3 giờ chưa xong thì bài vẫn tự hiện với phụ đề gốc." flush>
        {adding.length ? (
          <ul className="divide-y divide-line">
            {adding.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Title l={l} />
                <p className="text-sm text-muted max-sm:flex-1" role="status">
                  {l.step ? STEP[l.step] : "Đang xếp hàng"} · đã {minutes(now - l.startedAt)}
                </p>
                <ShowNow id={l.id} title={l.title} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">Không có bài nào đang thêm.</p>
        )}
      </SectionCard>
      <SectionCard title="Báo cáo" description="50 bài gần nhất. Chỗ chưa chắc: mở Sửa để nghe lại và bấm chọn." flush>
        {done.length ? (
          <ul className="divide-y divide-line">
            {done.map((l) => (
              <Report key={l.id} l={l} now={now} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">Chưa có báo cáo nào.</p>
        )}
      </SectionCard>
    </>
  );
}

export default function NewLessonsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewLessons />
    </Suspense>
  );
}
