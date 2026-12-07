import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { forClient, generalIds, prefs, stateIds } from "@/lib/lid";
import LidRunner from "@/components/lid/LidRunner";
import { LidShell } from "@/components/lid/LidParts";
import { ListSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Câu đánh dấu – Leben in Deutschland", robots: { index: false } };

async function Marked({ searchParams }: PageProps<"/leben-in-deutschland/danh-dau">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/leben-in-deutschland/danh-dau");
  const { lang, state } = await prefs();
  const mode = (await searchParams).mode === "lesen" ? "lesen" : "ueben";
  const all = quizBookmarks(user.id, "lid");
  // Chỉ 300 câu chung + câu của bang đang chọn — khớp số ở trang chủ / Chủ đề / Thống kê (câu của bang cũ vẫn giữ dấu sao)
  const inScope = new Set([...generalIds(), ...stateIds(state.code)]);
  const ids = all.filter((id) => inScope.has(id));
  return (
    <LidRunner
      key={mode}
      mode={mode}
      title="Câu đã đánh dấu"
      backHref="/leben-in-deutschland"
      questions={await forClient(ids)}
      userId={user.id}
      lang={lang}
      stats={quizStats(user.id, "lid")}
      bookmarks={all}
      modeLinks={{ lesen: "/leben-in-deutschland/danh-dau?mode=lesen", ueben: "/leben-in-deutschland/danh-dau" }}
      resumeKey={`lid:danh-dau:${mode}`}
    />
  );
}

export default function Page(props: PageProps<"/leben-in-deutschland/danh-dau">) {
  return (
    <LidShell>
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Marked {...props} />
      </Suspense>
    </LidShell>
  );
}
