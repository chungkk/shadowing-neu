"use client";

import { useEffect, useState, type ComponentProps } from "react";
import DrivingRunner, { type ExamSetup } from "./DrivingRunner";
import ExamDraftPrompt from "@/components/quiz/ExamDraftPrompt";
import { clearDraft, readDraft, type ExamDraft } from "@/lib/quiz/exam-draft";

type Props = Omit<ComponentProps<typeof DrivingRunner>, "mode" | "resume" | "exam" | "userId"> & { exam: ExamSetup; userId: number };

/** Thi thử lái xe: còn bài làm dở trên máy này thì hỏi làm tiếp hay thi đề mới, không thì vào thẳng đề server vừa bốc */
export default function DrivingExam(props: Props) {
  const { userId, exam } = props;
  const [draft, setDraft] = useState<ExamDraft | null>(null);
  const [resumed, setResumed] = useState(false);
  const { kind, ref, minutes } = exam;

  useEffect(() => {
    setDraft(readDraft(userId, { kind, ref, minutes })); // eslint-disable-line react-hooks/set-state-in-effect -- localStorage chỉ đọc được sau khi hydrate
    setResumed(false);
  }, [userId, kind, ref, minutes]);

  if (!draft) return <DrivingRunner {...props} mode="exam" />;
  if (resumed) return <DrivingRunner key="resumed" {...props} mode="exam" questions={draft.questions} resume={draft} />;

  return (
    <ExamDraftPrompt
      title={props.title}
      minutes={minutes}
      draft={draft}
      newLabel={kind === "bogen" ? "Làm lại từ đầu" : undefined}
      onResume={() => setResumed(true)}
      onNew={() => {
        clearDraft(userId, exam);
        setDraft(null);
      }}
    />
  );
}
