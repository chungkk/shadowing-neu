import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { classQuestionIds, forClient, prefs } from "@/lib/laixe";
import DrivingRunner from "@/components/laixe/DrivingRunner";
import { ListSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Câu đánh dấu · Lý thuyết lái xe", robots: { index: false } };

type P = PageProps<"/lai-xe/danh-dau">;

async function Marked({ searchParams }: P) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/lai-xe/danh-dau");
  const { cls, lang } = await prefs();
  const mode = (await searchParams).mode === "lesen" ? "lesen" : "ueben";
  const all = quizBookmarks(user.id, "fuehrerschein");
  // Chỉ câu thuộc hạng đang học (đổi hạng thì câu của hạng cũ vẫn giữ dấu sao, hiện lại khi đổi về) — khớp số ở trang chủ / Học / Thống kê
  const inClass = new Set(classQuestionIds(cls));
  const ids = all.filter((id) => inClass.has(id));
  return (
    <DrivingRunner
      key={mode}
      mode={mode}
      title="Câu đánh dấu"
      subtitle={`${ids.length} câu · hạng ${cls} · bấm ngôi sao để bỏ đánh dấu`}
      backHref="/lai-xe"
      questions={await forClient(ids, lang)}
      userId={user.id}
      lang={lang}
      stats={quizStats(user.id, "fuehrerschein")}
      bookmarks={all}
      modeLinks={{ lesen: "/lai-xe/danh-dau?mode=lesen", ueben: "/lai-xe/danh-dau" }}
      resumeKey={`laixe:pos:danh-dau:${mode}`}
    />
  );
}

export default function Page(props: P) {
  return (
    <main className="page" data-sec="laixe">
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Marked {...props} />
      </Suspense>
    </main>
  );
}
