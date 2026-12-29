"use client";

import { useEffect, useState, type ComponentProps } from "react";
import LidRunner, { lidDraftKey, type LidExam as Exam } from "./LidRunner";
import ExamDraftPrompt from "@/components/quiz/ExamDraftPrompt";
import { clearDraft, readDraft, type ExamDraft } from "@/lib/quiz/exam-draft";

type Props = Omit<ComponentProps<typeof LidRunner>, "mode" | "resume" | "exam" | "userId"> & { exam: Exam; userId: number };

/** Thi thử LiD: còn bài làm dở trên máy này thì hỏi làm tiếp hay thi đề mới, không thì vào thẳng đề server vừa bốc (như DrivingExam) */
export default function LidExam(props: Props) {
  const { userId, exam } = props;
  const { ref, minutes } = exam;
  const [draft, setDraft] = useState<ExamDraft | null>(null);
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    setDraft(readDraft(userId, lidDraftKey(ref, minutes))); // eslint-disable-line react-hooks/set-state-in-effect -- localStorage chỉ đọc được sau khi hydrate
    setResumed(false);
  }, [userId, ref, minutes]);

  if (!draft) return <LidRunner {...props} mode="exam" />;
  if (resumed) return <LidRunner key="resumed" {...props} mode="exam" questions={draft.questions} resume={draft} />;
  return (
    <ExamDraftPrompt
      title={props.title}
      minutes={minutes}
      draft={draft}
      onResume={() => setResumed(true)}
      onNew={() => {
        clearDraft(userId, lidDraftKey(ref, minutes));
        setDraft(null);
      }}
    />
  );
}
