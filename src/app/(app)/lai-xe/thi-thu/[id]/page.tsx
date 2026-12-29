import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getQuizExam, quizBookmarks } from "@/lib/db";
import { DEFAULT_CLASS, classInfo, forClient, gradable, isClassId, prefs } from "@/lib/laixe";
import { grade } from "@/lib/laixe/rules";
import DrivingRunner from "@/components/laixe/DrivingRunner";
import { ListSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Xem lại bài thi · Lý thuyết lái xe", robots: { index: false } };

async function Review({ params }: PageProps<"/lai-xe/thi-thu/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/lai-xe/thi-thu/${id}`);
  const exam = /^\d+$/.test(id) ? getQuizExam(user.id, "fuehrerschein", Number(id)) : null;
  if (!exam) notFound();
  const { lang } = await prefs();
  const orders = Object.fromEntries(exam.answers.map((a) => [a.qid, a.order]));
  const picked = Object.fromEntries(exam.answers.map((a) => [a.qid, a.picked]));
  // Số câu 5 điểm làm sai không lưu trong bảng bài thi → chấm lại từ đáp án đã chọn; thời gian theo hạng của bài thi
  const { fiveWrong } = grade(gradable(exam.answers.map((a) => a.qid)), picked, exam.maxErrorPoints);
  const { minutes } = classInfo(isClassId(exam.cls) ? exam.cls : DEFAULT_CLASS).exam;
  const when = new Date(exam.at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" });
  return (
    <DrivingRunner
      key={exam.id}
      mode="review"
      title={exam.kind === "bogen" ? `Đề mẫu ${exam.ref}` : `Thi thử hạng ${exam.cls}`}
      subtitle={`Làm lúc ${when}`}
      backHref="/lai-xe/thong-ke"
      questions={await forClient(exam.answers.map((a) => a.qid), lang, orders)}
      userId={user.id}
      lang={lang}
      bookmarks={quizBookmarks(user.id, "fuehrerschein")}
      exam={{ kind: exam.kind, ref: exam.ref, cls: exam.cls, minutes, maxErrorPoints: exam.maxErrorPoints }}
      review={{
        id: exam.id,
        picked,
        maxErrorPoints: exam.maxErrorPoints,
        result: { correct: exam.correct, total: exam.total, errorPoints: exam.errorPoints, fiveWrong, passed: exam.passed, failReason: exam.failReason },
      }}
    />
  );
}

export default function Page(props: PageProps<"/lai-xe/thi-thu/[id]">) {
  return (
    <main className="page" data-sec="laixe">
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Review {...props} />
      </Suspense>
    </main>
  );
}
