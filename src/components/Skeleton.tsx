import type { ReactNode } from "react";
import { BookOpen, Car, Database, FileStack, Flag, KeyRound, Landmark, Languages, ListOrdered, Repeat, RotateCcw, Star, TriangleAlert, UserRound } from "lucide-react";
import PageHeader, { type Sec } from "@/components/PageHeader";
import { ActionCard, BigCard } from "@/components/quiz/QuizParts";

/**
 * Khung giữ chỗ (fallback của <Suspense>) khi dữ liệu chưa tới. Quy tắc:
 * 1. Cái gì biết trước thì hiện THẬT (tiêu đề, tên thẻ, biểu tượng, link bấm được), chỉ che phần phải chờ.
 * 2. Mỗi loại trang một khung đúng dáng trang đó, dùng lại đúng class lưới / thẻ của trang → nội dung thế vào chỗ, không xô lệch.
 * 3. Chữ chờ dùng <Text> với đúng class cỡ chữ của chữ thật (text-sm, section-title…): độ cao dòng tự khớp. Đừng vẽ thanh h-4, h-5.
 *    Các dòng cạnh nhau dài ngắn khác nhau như chữ thật.
 * 4. Hình, ảnh, nút dùng <Box> với đúng kích thước và độ bo của thành phần thật.
 * 5. Không linh vật, hộp "Đang tải" hay vòng xoay đè lên khung.
 * Màu + ánh sáng: components/data.css. Nhịp hiện và chiều cao tối thiểu: .skeleton-stage.
 */
function Stage({ label = "Đang tải", className = "", children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`skeleton-stage ${className}`} aria-busy="true">
      <span className="sr-only" role="status">{label}</span>
      {children}
    </div>
  );
}

/** Một dòng chữ đang chờ: cao đúng 1 dòng của cỡ chữ trong className */
const Text = ({ className = "" }: { className?: string }) => <span className={`skeleton-text ${className}`} aria-hidden />;
/** Ảnh, nút, huy hiệu đang chờ */
const Box = ({ className = "" }: { className?: string }) => <span className={`skeleton block ${className}`} aria-hidden />;
const Btn = ({ className = "w-28" }: { className?: string }) => <Box className={`h-10 rounded-[var(--radius)] ${className}`} />;

const times = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const TITLE_W = ["w-3/5", "w-2/5", "w-1/2", "w-[45%]", "w-[55%]", "w-1/3"];
const pick = (i: number) => TITLE_W[i % TITLE_W.length];

/** Đầu trang con — khớp PageHeader compact */
function Head({ back = false }: { back?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      {back && <Text className="w-28 text-sm" />}
      <div className="flex flex-col gap-2">
        <Text className="page-title page-title-sm w-3/5 max-w-sm" />
        <Text className="w-11/12 max-w-lg text-base leading-relaxed" />
      </div>
    </div>
  );
}

/** Các hàng trong một thẻ */
function Rows({ rows, icon = false }: { rows: number; icon?: boolean }) {
  return (
    <div className="card divide-y divide-line overflow-hidden p-0">
      {times(rows, (i) => (
        <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
          {icon && <Box className="size-10 shrink-0 rounded-full" />}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Text className={`text-base leading-snug ${pick(i)}`} />
            <Text className={`text-sm ${i % 2 ? "w-24" : "w-32"}`} />
          </div>
          <Text className="w-10 text-sm" />
        </div>
      ))}
    </div>
  );
}

const LessonCard = () => (
  <div className="card flex flex-col overflow-hidden p-0">
    <Box className="aspect-video rounded-none" />
    <div className="flex flex-col gap-3 p-3.5">
      <div className="min-h-[2.6em] text-sm leading-snug">
        <Text className="w-11/12" />
        <Text className="w-3/5" />
      </div>
      <Text className="w-14 text-xs" />
    </div>
  </div>
);

const PaneHead = ({ right = "w-16" }: { right?: string }) => (
  <div className="pane-head">
    <Text className="w-20 text-xs" />
    <Box className={`h-8 rounded-[var(--radius-sm)] ${right}`} />
  </div>
);

/** Phần dưới ô tìm của Tra câu khi chưa tra gì: câu giới thiệu + các từ gợi ý */
export function SearchIntroSkeleton() {
  return (
    <div className="mt-4 flex flex-col gap-3" aria-hidden>
      <div className="text-[0.9375rem] leading-relaxed sm:text-base">
        <Text className="w-11/12 max-w-xl" />
        <Text className="w-3/5 sm:hidden" />
      </div>
      <h2 className="text-sm font-bold text-foreground">Thử các từ này</h2>
      <div className="flex flex-wrap gap-2">
        {["w-24", "w-24", "w-24", "w-28", "w-28", "w-28"].map((w, i) => (
          <Box key={i} className={`h-10 rounded-full ${w}`} />
        ))}
      </div>
    </div>
  );
}

/** Một thẻ hàng ngang: tên + một dòng phụ (Đề chung, Sổ từ của bạn…). Dùng thẳng làm fallback, không cần <Stage> */
export function RowCardSkeleton({ icon = false }: { icon?: boolean }) {
  return (
    <div className="card flex min-h-[4.75rem] items-center gap-3.5 p-4 sm:px-5" aria-hidden>
      {icon && <Box className="size-10 shrink-0 rounded-full" />}
      <div className="flex-1">
        <Text className="w-2/5 max-w-56 text-base leading-snug" />
        <Text className="w-4/5 max-w-sm text-sm" />
      </div>
    </div>
  );
}

/** Thẻ bài viết dọc — khớp BlogCard ở Trang chủ, trang Tiếng Đức */
export function BlogCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`card flex min-h-96 flex-col overflow-hidden p-0 ${className}`} aria-hidden>
      <Box className="h-44 rounded-none" />
      <div className="flex flex-col gap-2.5 p-5">
        <Text className="w-28 text-xs" />
        <div className="text-lg leading-snug">
          <Text className="w-11/12" />
          <Text className="w-3/5" />
        </div>
        <div className="text-sm leading-relaxed">
          <Text className="w-full" />
          <Text className="w-4/5" />
        </div>
      </div>
    </div>
  );
}

/** Một cột / khung làm bài: đầu khung, hình, vài dòng chữ (Tra câu, Đề chung) */
export function PaneSkeleton({ media = false, className = "" }: { media?: boolean; className?: string }) {
  return (
    <div className={`card flex flex-col gap-4 ${className}`} aria-hidden>
      <PaneHead />
      {media && <Box className="aspect-video rounded-[var(--radius)]" />}
      {times(media ? 2 : 6, (i) => (
        <Text key={i} className={`text-base ${pick(i)}`} />
      ))}
    </div>
  );
}

/** Thư viện / kho bài — khớp MyLibrary. head: trang chưa có tiêu đề ở ngoài · wide: điện thoại một cột như trang trình độ, kênh */
export function LessonGridSkeleton({ count = 8, head = false, wide = false }: { count?: number; head?: boolean; wide?: boolean }) {
  return (
    <Stage className="flex flex-col gap-8" label="Đang tải bài học">
      {head && <Head back={wide} />}
      <div className="flex flex-col gap-4">
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Text className="section-title w-44" />
        </div>
        <div className={wide ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"}>
          {times(count, (i) => (
            <LessonCard key={i} />
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Màn học một bài — khớp 3 cột của ShadowPlayer (Chính tả / Shadowing) */
export function PlayerSkeleton({ children }: { children?: ReactNode }) {
  return (
    <Stage className="lesson mx-auto flex w-full max-w-[1800px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 md:p-6 lg:min-h-[calc(100svh-3.5rem)]" label="Đang mở bài">
      <div className="flex min-h-10 items-center gap-4">
        <Text className="w-8 shrink-0 text-sm sm:w-20" />
        <Text className="w-4/5 max-w-xl text-lg" />
        <Box className="ml-auto h-7 w-16 shrink-0 rounded-full max-sm:hidden" />
      </div>
      <Btn className="w-44" />
      {children}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="card flex flex-col gap-4 xl:min-h-[30rem]">
          <PaneHead />
          <Box className="h-11 rounded-[var(--radius)]" />
          <div className="grid grid-cols-3 gap-2">
            {times(3, (i) => (
              <Btn key={i} className="w-full" />
            ))}
          </div>
        </div>
        <div className="card flex flex-col gap-5 xl:min-h-[30rem]">
          <PaneHead right="w-24" />
          <Box className="h-1.5 rounded-full" />
          <div className="flex flex-wrap gap-2">
            {["w-16", "w-10", "w-20", "w-12", "w-14", "w-24", "w-16"].map((w, i) => (
              <Box key={i} className={`h-10 rounded-full ${w}`} />
            ))}
          </div>
          <div>
            <Text className="w-full text-sm leading-relaxed" />
            <Text className="w-4/5 text-sm leading-relaxed" />
          </div>
          <div className="grid grid-cols-[1.6fr_1fr] gap-2">
            <Btn className="w-full" />
            <Btn className="w-full" />
          </div>
        </div>
        <div className="card flex flex-col gap-3 lg:col-span-2 xl:col-span-1 xl:min-h-[30rem]">
          <PaneHead right="w-10" />
          {times(7, (i) => (
            <div key={i} className="flex items-center gap-3 px-2 py-1.5">
              <Box className="size-6 shrink-0 rounded-md" />
              <Text className={`text-base ${pick(i)}`} />
              <Text className="ml-auto w-8 text-xs" />
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Sổ từ vựng, màn học bộ từ — khớp VocabList */
export function VocabSkeleton() {
  return (
    <Stage className="flex flex-col gap-5" label="Đang tải từ vựng">
      <div className="flex flex-col gap-2">
        <Text className="page-title page-title-sm w-52" />
        <Text className="w-64 text-base leading-relaxed" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Box className="h-11 rounded-[var(--radius)] max-sm:w-full sm:flex-1" />
        <Box className="h-11 w-40 rounded-[var(--radius)] max-sm:flex-1" />
        <Box className="h-11 w-28 rounded-[var(--radius)]" />
      </div>
      <div className="flex flex-col gap-3">
        <Text className="w-36 text-base" />
        <div className="card divide-y divide-line overflow-hidden p-0">
          {times(7, (i) => (
            <div key={i} className="grid min-h-[4.5rem] grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 px-4 py-3 lg:grid-cols-[14rem_14rem_minmax(0,1fr)_auto]">
              <div>
                <Text className={`text-lg leading-snug ${i % 2 ? "w-24" : "w-32"}`} />
                <Text className="w-20 text-xs" />
              </div>
              <div className="flex gap-3 pt-1 lg:order-last">
                {times(3, (j) => (
                  <Box key={j} className="size-5 rounded-md" />
                ))}
              </div>
              <Text className={`text-base max-lg:col-span-2 ${i % 3 ? "w-28" : "w-20"}`} />
              <Text className={`text-sm max-lg:hidden ${pick(i)}`} />
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

// Cùng tên, cùng biểu tượng với SECTIONS trong SettingsForms
const SETTINGS_NAV = [
  ["Hồ sơ & tiến độ", UserRound],
  ["Tiếng Đức", Languages],
  ["Lái xe", Car],
  ["Leben in DE", Landmark],
  ["Tài khoản", KeyRound],
  ["Dữ liệu", Database],
] as const;

/** Hồ sơ & cài đặt — khớp SettingsForms */
export function SettingsSkeleton() {
  return (
    <Stage className="settings-layout">
      <div className="flex gap-1 overflow-hidden text-sm font-medium text-muted lg:flex-col" aria-hidden>
        {SETTINGS_NAV.map(([label, Icon]) => (
          <span key={label} className="flex min-h-9 shrink-0 items-center gap-2.5 px-3 whitespace-nowrap">
            <Icon className="size-4" /> {label}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-8">
        <div className="settings-card">
          <div className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:gap-6 sm:p-6">
            <Box className="size-24 shrink-0 rounded-full" />
            <div className="flex w-full flex-col gap-1 max-sm:items-center">
              <Text className="section-title w-44" />
              <Text className="w-52 text-sm" />
              <div className="mt-1 flex gap-2">
                <Box className="h-5 w-16 rounded-md" />
                <Box className="h-5 w-28 rounded-md" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
            {times(4, (i) => (
              <div key={i} className="flex flex-col gap-1 p-5">
                <Text className="w-20 text-sm" />
                <Text className="w-10 text-2xl" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-line p-5">
            <Text className="w-20 text-sm" />
            <Box className="h-32 rounded-[var(--radius-sm)]" />
          </div>
        </div>
      </div>
    </Stage>
  );
}

/** Danh sách hàng trong một thẻ (câu sai, câu đánh dấu…). title: trang chưa có tiêu đề ở ngoài */
export function ListSkeleton({ rows = 6, title = true }: { rows?: number; title?: boolean }) {
  return (
    <Stage className="flex flex-col gap-7">
      {title && <Head />}
      <Rows rows={rows} />
    </Stage>
  );
}

/** Đề mẫu lái xe: thẻ "Đã đậu" + lưới thẻ từng đề. Số đề và tên nút biết trước nên hiện thật */
export function BogenSkeleton({ count }: { count: number }) {
  return (
    <Stage className="flex flex-col gap-[inherit]">
      <div className="card flex flex-col gap-2" aria-hidden>
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-muted">Đã đậu</span>
          <Text className="w-16 text-xl" />
        </p>
        <div className="progress" />
        <Text className="field-hint w-4/5 max-w-sm" />
      </div>
      <ul className="grid gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4" aria-hidden>
        {times(count, (i) => (
          <li key={i} className="tile flex flex-col gap-3">
            <span className="font-display text-xl font-extrabold tracking-[-0.02em]">Đề {i + 1}</span>
            <span className="flex h-2 gap-1">
              {times(3, (k) => (
                <span key={k} className="h-2 flex-1 rounded-full bg-line" />
              ))}
            </span>
            <span className="flex gap-1.5">
              {["Đọc", "Luyện", "Thi"].map((label) => (
                <span key={label} className="btn btn-sm flex-1 text-muted">
                  {label}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  );
}

const HOME: Partial<Record<Sec, { title: string; learn: string; exam: string; base: string; third: { title: string; href: string; icon: typeof Star } }>> = {
  laixe: { title: "Lý thuyết lái xe Đức", base: "/lai-xe", learn: "/lai-xe/hoc", exam: "/lai-xe/thi-thu", third: { title: "Đề mẫu chính thức", href: "/lai-xe/de-mau", icon: FileStack } },
  lid: { title: "Leben in Deutschland", base: "/leben-in-deutschland", learn: "/leben-in-deutschland/chu-de", exam: "/leben-in-deutschland/thi-thu", third: { title: "10 câu riêng của bang", href: "/leben-in-deutschland/chu-de", icon: Landmark } },
};

/** Trang đầu khu Lái xe / LiD: thẻ thật, bấm được ngay; chỉ số liệu là chờ */
export function QuizHomeSkeleton({ sec }: { sec: "laixe" | "lid" }) {
  const h = HOME[sec]!;
  return (
    <Stage className="flex flex-col gap-7">
      <PageHeader mascot sec={sec} title={h.title} sub={<Text className="w-72 max-w-full" />}>
        <Box className="h-2 rounded-full" />
        <div className="flex justify-between">
          <Text className="w-28 text-sm" />
          <Text className="w-36 text-sm" />
        </div>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <BigCard href={h.learn} icon={BookOpen} title="Học theo chủ đề" text={<Text className="w-3/5" />} />
        <BigCard href={h.exam} icon={Flag} title="Thi thử" text={<Text className="w-3/4" />} primary />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <ActionCard href={`${h.base}/cau-sai`} icon={RotateCcw} title="Ôn câu sai" text={<Text className="w-28" />} />
        <ActionCard href={`${h.base}/danh-dau`} icon={Star} title="Câu đánh dấu" text={<Text className="w-36" />} />
        <ActionCard href={h.third.href} icon={h.third.icon} title={h.third.title} text={<Text className="w-32" />} />
      </div>
    </Stage>
  );
}

/** Học theo chủ đề: lối tắt thật, danh sách chủ đề chờ */
export function TopicsSkeleton({ sec }: { sec: "laixe" | "lid" }) {
  const lx = sec === "laixe";
  const base = lx ? "/lai-xe" : "/leben-in-deutschland";
  return (
    <Stage className="flex flex-col gap-7">
      <div className="grid gap-3 sm:grid-cols-3">
        <ActionCard href={`${base}/danh-dau`} icon={Star} title="Câu đánh dấu" text={<Text className="w-36" />} />
        <ActionCard href={`${base}/cau-sai`} icon={RotateCcw} title="Ôn câu sai" text={<Text className="w-28" />} />
        <ActionCard href={lx ? "/lai-xe/hoc/grund?mode=lesen" : `${base}/tat-ca?mode=lesen`} icon={BookOpen} title="Đọc lướt đáp án" text="Có sẵn đáp án đúng" />
        {lx && (
          <>
            <ActionCard href="/lai-xe/hoc/tat-ca" icon={ListOrdered} title="Luyện tất cả" text={<Text className="w-32" />} />
            <ActionCard href="/lai-xe/hoc/5-diem" icon={TriangleAlert} title="Câu 5 điểm" text={<Text className="w-36" />} />
            <ActionCard href="/lai-xe/cau-sai?tu=hay-nham" icon={Repeat} title="Câu hay nhầm" text={<Text className="w-40" />} />
          </>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex-1">
            <Text className="section-title w-44" />
            <Text className="w-64 max-w-full text-sm" />
          </div>
          <div className="flex gap-2 max-sm:w-full">
            <Btn className="w-28 max-sm:flex-1" />
            <Btn className="w-36 max-sm:flex-1" />
          </div>
        </div>
        <Rows rows={6} />
      </div>
    </Stage>
  );
}

/** Màn câu hỏi Lái xe / LiD. .quiz-session: ẩn sẵn dải thông báo và thanh dưới như màn thật → không giật khi câu hỏi tới */
export function QuestionSkeleton() {
  return (
    <Stage className="quiz-session flex flex-col gap-4" label="Đang mở câu hỏi">
      <div className="flex items-center gap-3">
        <Box className="size-10 shrink-0 rounded-[var(--radius)]" />
        <div className="min-w-0 flex-1">
          <Text className="page-title w-3/5 max-w-md" />
          <Text className="w-2/5 max-w-60 text-sm" />
        </div>
      </div>
      <Btn className="w-52" />
      <div className="card flex min-h-[27rem] flex-col overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Box className="h-6 w-20 rounded-full" />
          <Box className="h-6 w-24 rounded-full" />
          <Box className="ml-auto h-6 w-16 rounded-full" />
        </div>
        <div className="flex flex-col gap-6 p-5">
          <div>
            <Text className="w-4/5 max-w-xl text-lg leading-snug" />
            <Text className="w-3/5 max-w-md text-base" />
          </div>
          {["w-3/5", "w-4/5", "w-1/2"].map((w, i) => (
            <div key={i} className="flex items-start gap-3">
              <Box className="size-6 shrink-0 rounded-md" />
              <div className="flex-1">
                <Text className={`max-w-lg text-base ${w}`} />
                <Text className="w-2/5 max-w-sm text-sm" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Màn chuẩn bị thi thử: một thẻ thông tin đề + nút bắt đầu */
export function ExamStartSkeleton() {
  return (
    <Stage className="flex flex-col gap-7">
      <div className="card flex flex-col gap-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Box className="size-12 shrink-0 rounded-[var(--radius)]" />
          <div className="flex-1">
            <Text className="section-title w-4/5 max-w-xs" />
            <Text className="w-20 text-sm" />
          </div>
        </div>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {["w-4/5", "w-2/5", "w-11/12", "w-3/5"].map((w, i) => (
            <div key={i} className={`flex items-center gap-3 border-line py-3 ${i < 3 ? "border-b" : ""} ${i === 2 ? "sm:border-b-0" : ""}`}>
              <Box className="size-5 shrink-0 rounded-md" />
              <Text className={`text-[0.95rem] leading-snug ${w}`} />
            </div>
          ))}
        </div>
        <Box className="h-12 w-36 rounded-[var(--radius)] max-sm:w-full" />
      </div>
    </Stage>
  );
}

/** Thống kê Lái xe / LiD: 3 vòng tròn, 4 chỉ số, danh sách bài thi */
export function QuizStatsSkeleton() {
  return (
    <Stage className="flex flex-col gap-7">
      <div className="grid gap-3 sm:grid-cols-3">
        {times(3, (i) => (
          <div key={i} className="card flex flex-col items-center gap-2 p-5">
            <span className="skeleton-ring size-32" aria-hidden />
            <Text className="w-28 text-base" />
            <Text className="w-44 text-xs" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {times(4, (i) => (
          <div key={i} className="card">
            <Text className="w-12 text-2xl" />
            <Text className="w-28 text-xs" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="section-title">10 bài thi gần nhất</h2>
        <Rows rows={4} />
      </div>
    </Stage>
  );
}

/** Các thẻ cài đặt xếp dọc */
export function CardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Stage className="flex flex-col gap-5">
      {times(count, (i) => (
        <div key={i} className="card flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Box className="size-5 rounded-md" />
            <Text className={`section-title ${i % 2 ? "w-24" : "w-32"}`} />
          </div>
          <Text className={`text-sm ${i % 2 ? "w-3/5" : "w-4/5"}`} />
          <Btn className={i % 2 ? "w-36" : "w-full max-w-xs"} />
        </div>
      ))}
    </Stage>
  );
}

/** Chọn hạng bằng: các nhóm thẻ 3 cột */
export function PickerSkeleton() {
  return (
    <Stage className="flex flex-col gap-7">
      {[1, 5].map((n) => (
        <div key={n} className="flex flex-col gap-3">
          <Text className={`section-title ${n > 1 ? "w-36" : "w-16"}`} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {times(n, (i) => (
              <div key={i} className="card flex gap-3">
                <Box className="size-10 shrink-0 rounded-full" />
                <div className="flex-1">
                  <Text className={`text-base ${pick(i)}`} />
                  <Text className="w-11/12 text-sm" />
                  <Text className="w-4/5 text-sm" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Stage>
  );
}

const Paragraph = ({ last = "w-2/3" }: { last?: string }) => (
  <div>
    <Text className="section-title mb-2 w-1/2 max-w-xs" />
    <Text className="w-full text-base leading-relaxed" />
    <Text className="w-[94%] text-base leading-relaxed" />
    <Text className="w-[97%] text-base leading-relaxed" />
    <Text className={`text-base leading-relaxed ${last}`} />
  </div>
);

/** Trang bài đọc: Ngữ pháp, Cẩm nang, mẫu thư */
export function ArticleSkeleton() {
  return (
    <Stage className="flex flex-col gap-10" label="Đang mở bài">
      <Head back />
      <div className="flex max-w-3xl flex-col gap-10">
        <Paragraph />
        <Paragraph last="w-2/5" />
        <Paragraph last="w-4/5" />
      </div>
    </Stage>
  );
}

/** Bài viết Góc tiếng Đức: tờ giấy trắng + mục lục bên phải */
export function BlogPostSkeleton() {
  return (
    <Stage className="flex flex-col gap-4" label="Đang mở bài">
      <div className="flex min-h-10 items-center">
        <Text className="w-28 text-sm" />
      </div>
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-start">
        <div className="card blog-sheet px-4 py-7 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none sm:p-8 lg:px-10 lg:py-12">
          <div className="blog-col flex flex-col gap-4">
            <Text className="w-36 text-sm" />
            <div>
              <Text className="blog-title w-11/12" />
              <Text className="blog-title w-3/5" />
            </div>
            <div className="flex items-center gap-3">
              <Box className="size-11 rounded-full" />
              <div className="flex-1 text-sm">
                <Text className="w-16" />
                <Text className="w-40" />
              </div>
            </div>
            <Box className="mt-2 aspect-video rounded-[var(--radius)]" />
            <div className="mt-4">
              <Paragraph />
            </div>
          </div>
        </div>
        <div className="hidden flex-col gap-3 lg:flex">
          <Text className="mb-1 w-24 text-sm" />
          {["w-4/5", "w-3/5", "w-11/12", "w-1/2", "w-2/3", "w-2/5"].map((w, i) => (
            <Text key={i} className={`text-sm ${w}`} />
          ))}
        </div>
      </div>
    </Stage>
  );
}

/** Danh sách Góc tiếng Đức: nhãn lọc, thẻ lớn, rồi 2 cột — khớp BlogCard */
export function BlogListSkeleton() {
  return (
    <Stage className="flex flex-col gap-5" label="Đang tải bài viết">
      <div className="flex flex-wrap gap-2">
        {["w-16", "w-36", "w-28", "w-32", "w-36"].map((w, i) => (
          <Box key={i} className={`h-9 rounded-full ${w}`} />
        ))}
      </div>
      <div className="card grid overflow-hidden p-0 lg:grid-cols-[1.27fr_1fr]">
        <Box className="aspect-video rounded-none lg:aspect-auto lg:min-h-80" />
        <div className="flex flex-col gap-3 p-5 sm:p-7">
          <Text className="w-28 text-xs" />
          <div className="font-display text-2xl leading-snug sm:text-3xl">
            <Text className="w-4/5" />
            <Text className="w-3/5" />
          </div>
          <div className="text-base leading-relaxed">
            <Text className="w-full" />
            <Text className="w-[94%]" />
            <Text className="w-1/2" />
          </div>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {times(2, (i) => (
          <div key={i} className="card flex overflow-hidden p-0">
            <Box className="min-h-44 w-2/5 rounded-none" />
            <div className="flex flex-1 flex-col gap-2 p-5">
              <Text className="w-24 text-xs" />
              <div className="text-lg leading-snug">
                <Text className="w-full" />
                <Text className="w-3/5" />
              </div>
              <div className="text-sm leading-relaxed">
                <Text className="w-11/12" />
                <Text className="w-2/3" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </Stage>
  );
}

/** Trang Thuyết minh: ô dán link rồi lưới video */
export function VideoGridSkeleton() {
  return (
    <Stage className="flex flex-col gap-7" label="Đang tải video">
      <div className="mx-auto flex w-full max-w-2xl gap-2">
        <Box className="h-11 flex-1 rounded-[var(--radius)]" />
        <Box className="h-11 w-32 rounded-[var(--radius)]" />
      </div>
      <Text className="w-28 text-base" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {times(8, (i) => (
          <div key={i} className="flex flex-col gap-2">
            <Box className="aspect-video rounded-[var(--radius)]" />
            <Text className={`text-sm ${i % 2 ? "w-3/5" : "w-11/12"}`} />
          </div>
        ))}
      </div>
    </Stage>
  );
}

/** Trang chủ: khối màu đậm (khách và người đã đăng nhập cùng hình khối) rồi tới một hàng thẻ */
export function HomeSkeleton() {
  return (
    <Stage className="flex flex-col gap-14 sm:gap-20">
      <div className="home-hero on-band flex min-h-[25rem] flex-col justify-center gap-5 px-6 py-9 sm:px-12 lg:min-h-[27rem]">
        <Text className="w-44 text-base" />
        <div>
          <Text className="display w-4/5 max-w-md" />
          <Text className="display w-3/5 max-w-xs" />
        </div>
        <Text className="w-11/12 max-w-md text-lg leading-relaxed" />
        <Box className="h-12 w-36 rounded-[var(--radius)]" />
      </div>
      <div className="card flex items-center gap-4 p-4 sm:px-5">
        <div className="flex-1">
          <Text className="w-2/5 max-w-60 text-base" />
          <Text className="w-4/5 max-w-sm text-sm" />
        </div>
      </div>
    </Stage>
  );
}

/** Trang quản trị: tiêu đề, hàng thẻ chỉ số, bảng — khớp AdminPageHeader, KpiCard, SectionCard */
export function AdminSkeleton({ kpis = 4, rows = 8, thumb = false }: { kpis?: number; rows?: number; thumb?: boolean }) {
  return (
    <Stage className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Text className="w-44 text-xl leading-tight" />
        <Text className="w-36 text-xs" />
        <Text className="w-4/5 max-w-lg text-sm leading-relaxed" />
      </div>
      {kpis > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {times(kpis, (i) => (
            <div key={i} className="card admin-panel flex flex-col gap-0.5 border-t-line-strong px-4 py-3.5">
              <Text className="w-12 text-2xl leading-tight" />
              <Text className={`text-sm ${i % 2 ? "w-20" : "w-28"}`} />
              <Text className="w-4/5 text-xs" />
            </div>
          ))}
        </div>
      )}
      <div className="card admin-panel divide-y divide-line border-t-line-strong p-0">
        <div className="px-4 py-3.5">
          <Text className="w-40 text-base" />
        </div>
        {times(rows, (i) => (
          <div key={i} className="flex min-h-14 items-center gap-4 px-4 py-2.5">
            {thumb && <Box className="h-10 w-16 shrink-0 rounded-md" />}
            <div className="min-w-0 flex-1">
              <Text className={`text-sm ${pick(i)}`} />
              <Text className="w-24 text-xs" />
            </div>
            <Text className="w-20 text-sm max-sm:hidden" />
            <Text className="w-12 text-sm" />
          </div>
        ))}
      </div>
    </Stage>
  );
}

/** Biểu mẫu (thêm / sửa bài học, sửa phụ đề) */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <Stage>
      <div className="card flex flex-col gap-4">
        {times(fields, (i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Text className={`text-sm ${i % 2 ? "w-20" : "w-28"}`} />
            <Box className="h-11 rounded-[var(--radius)]" />
          </div>
        ))}
        <Box className="h-60 rounded-[var(--radius)]" />
        <div className="flex gap-2">
          <Btn className="w-32" />
          <Btn className="w-20" />
        </div>
      </div>
    </Stage>
  );
}

/** Bảng xếp hạng — khớp trang /leaderboard */
export function LeaderboardSkeleton() {
  return (
    <Stage className="flex flex-col gap-7" label="Đang tải bảng xếp hạng">
      <div className="card p-4 sm:p-5">
        <Text className="w-32 text-sm" />
        <Text className="w-24 text-2xl" />
      </div>
      <div className="card flex items-center gap-4 p-4 sm:p-5">
        <Box className="size-12 shrink-0 rounded-full" />
        <div className="flex-1">
          <Text className="w-36 text-lg leading-tight" />
          <Text className="w-4/5 max-w-60 text-sm" />
        </div>
        <Box className="h-8 w-20 rounded-full" />
      </div>
      <div className="card divide-y divide-line overflow-hidden p-0">
        {times(6, (i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-2.5">
            <Text className="w-5 text-sm" />
            <Box className="size-9 shrink-0 rounded-full" />
            <Text className={`text-base ${i % 2 ? "w-24" : "w-32"}`} />
            <Text className="ml-auto w-14 text-sm" />
          </div>
        ))}
      </div>
    </Stage>
  );
}
