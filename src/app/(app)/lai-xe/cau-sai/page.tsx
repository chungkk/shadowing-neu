import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getQuizExam, listQuizExams, quizBookmarks, quizStats } from "@/lib/db";
import { classQuestionIds, forClient, gradable, prefs } from "@/lib/laixe";
import { isRight } from "@/lib/laixe/rules";
import { OFTEN_WRONG } from "@/lib/quiz/types";
import DrivingRunner from "@/components/laixe/DrivingRunner";
import { ListSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Câu sai · Lý thuyết lái xe", robots: { index: false } };

type P = PageProps<"/lai-xe/cau-sai">;

async function Wrong({ searchParams }: P) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/lai-xe/cau-sai");
  const { cls, lang } = await prefs();
  const { tu: rawTu, bai } = await searchParams;
  const tu = typeof rawTu === "string" ? rawTu : "";
  const lastExam = tu === "bai-thi";
  let ids: string[];
  let title = "Ôn câu sai";
  let subtitle = `Các câu lần gần nhất làm sai · hạng ${cls}`;
  if (lastExam) {
    // Câu sai của 1 bài thi — &bai=<id>: bài đang xem lại; không có thì bài gần nhất
    const examId = bai === undefined ? listQuizExams(user.id, "fuehrerschein", 1)[0]?.id : Number(bai);
    const exam = Number.isInteger(examId) ? getQuizExam(user.id, "fuehrerschein", examId!) : null;
    const picked = Object.fromEntries((exam?.answers ?? []).map((a) => [a.qid, a.picked]));
    ids = exam ? gradable(exam.answers.map((a) => a.qid)).filter((q) => !isRight(q, picked[q.id])).map((q) => q.id) : [];
    title = bai === undefined ? "Câu sai của bài thi gần nhất" : "Câu sai của bài thi";
    subtitle = exam ? `${exam.kind === "bogen" ? `Đề mẫu ${exam.ref}` : `Thi thử hạng ${exam.cls}`} · ${ids.length} câu` : bai === undefined ? "Chưa có bài thi nào" : "Không tìm thấy bài thi";
  } else if (tu === "hay-nham") {
    // Câu hay nhầm: đã sai ≥ 2 lần, kể cả khi lần gần nhất làm đúng (Ôn câu sai chỉ xét lần gần nhất) — sai nhiều nhất trước
    const stats = quizStats(user.id, "fuehrerschein");
    ids = classQuestionIds(cls)
      .filter((id) => (stats[id]?.wrong ?? 0) >= OFTEN_WRONG)
      .sort((a, b) => stats[b].wrong - stats[a].wrong);
    title = "Câu hay nhầm";
    subtitle = `Các câu đã làm sai từ ${OFTEN_WRONG} lần · hạng ${cls}`;
  } else {
    const stats = quizStats(user.id, "fuehrerschein");
    ids = classQuestionIds(cls).filter((id) => stats[id] && !stats[id].lastOk);
  }
  return (
    <DrivingRunner
      key={`${tu}:${bai ?? ""}`}
      mode="ueben"
      title={title}
      subtitle={subtitle}
      backHref="/lai-xe"
      questions={await forClient(ids, lang)}
      userId={user.id}
      lang={lang}
      stats={quizStats(user.id, "fuehrerschein")}
      bookmarks={quizBookmarks(user.id, "fuehrerschein")}
    />
  );
}

export default function Page(props: P) {
  return (
    <main className="page" data-sec="laixe">
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Wrong {...props} />
      </Suspense>
    </main>
  );
}
