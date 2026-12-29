import { Play, RotateCw } from "lucide-react";
import Mascot from "@/components/Mascot";
import { Button } from "@/components/ui/Button";
import { formatDuration } from "@/lib/laixe/rules";
import type { ExamDraft } from "@/lib/quiz/exam-draft";

/** Còn bài thi làm dở trên máy này: làm tiếp hay bỏ, thi đề mới (Lái xe + LiD) */
export default function ExamDraftPrompt({ title, minutes, draft, newLabel = "Thi đề mới", onResume, onNew }: { title: string; minutes: number; draft: ExamDraft; newLabel?: string; onResume: () => void; onNew: () => void }) {
  const answered = draft.questions.filter((q) => draft.picked[q.id]?.length).length;
  return (
    <section className="card flex flex-col items-center gap-4 text-center sm:p-8" aria-labelledby="exam-draft">
      <Mascot className="size-20" />
      <h1 id="exam-draft" className="page-title">
        Bạn có bài thi đang làm dở
      </h1>
      <p className="text-muted tabular-nums">
        {title} · đã làm {answered}/{draft.questions.length} câu · còn {formatDuration(minutes * 60 - draft.elapsedMs / 1000)}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="primary" onClick={onResume}>
          <Play className="size-4" /> Làm tiếp
        </Button>
        <Button type="button" onClick={onNew}>
          <RotateCw className="size-4" /> {newLabel}
        </Button>
      </div>
    </section>
  );
}
