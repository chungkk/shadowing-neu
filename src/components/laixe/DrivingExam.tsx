"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Play, RotateCw } from "lucide-react";
import DrivingRunner, { type ExamSetup } from "./DrivingRunner";
import Mascot from "@/components/Mascot";
import { Button } from "@/components/ui/Button";
import { formatDuration } from "@/lib/laixe/rules";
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

  const answered = draft.questions.filter((q) => draft.picked[q.id]?.length).length;
  return (
    <section className="card flex flex-col items-center gap-4 text-center sm:p-8" aria-labelledby="lx-draft">
      <Mascot className="size-20" />
      <h1 id="lx-draft" className="page-title">
        Bạn có bài thi đang làm dở
      </h1>
      <p className="text-muted tabular-nums">
        {props.title} · đã làm {answered}/{draft.questions.length} câu · còn {formatDuration(minutes * 60 - draft.elapsedMs / 1000)}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="primary" onClick={() => setResumed(true)}>
          <Play className="size-4" /> Làm tiếp
        </Button>
        <Button
          type="button"
          onClick={() => {
            clearDraft(userId, exam);
            setDraft(null);
          }}
        >
          <RotateCw className="size-4" /> {kind === "bogen" ? "Làm lại từ đầu" : "Thi đề mới"}
        </Button>
      </div>
    </section>
  );
}
