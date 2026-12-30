"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

/** Trang Sửa bài: trạng thái lượt hoàn thiện phụ đề (lib/lesson-polish.ts) và nút cho nhiều máy nghe lại cả bài */
export default function PolishButton({ id, state, marks = 0 }: { id: number; state: "waiting" | "done" | "none"; marks?: number }) {
  const [sent, setSent] = useState(state === "waiting");
  const [error, setError] = useState("");
  const start = async () => {
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/align?polish=${id}`, { method: "POST" });
      if (!res.ok) throw new Error(`Lỗi máy chủ (${res.status})`);
      setSent(true);
    } catch (e) {
      setError(e instanceof TypeError ? "Không kết nối được máy chủ." : (e as Error).message);
    }
  };
  if (sent) {
    return (
      <p className="field-hint" role="status">
        Đang chờ hoặc đang được Whisper, Nano và Gemini nghe lại để sửa chữ và canh giờ. Việc này chạy ngầm, bài dài có thể mất vài giờ. Nên đợi xong rồi hãy sửa phụ đề.
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="soft" size="sm" onClick={start}>
        Cho nhiều máy nghe lại phụ đề
      </Button>
      <span className="field-hint">{state === "done" ? `Bài này đã được hoàn thiện một lần${marks ? `, chỉnh dấu câu / chữ hoa ở ${marks} từ` : ""}.` : "Sửa từ nghe sai rồi canh lại giờ. Dòng bạn đã sửa tay được giữ nguyên."}</span>
      {error && (
        <p role="alert" className="alert alert-err">
          {error}
        </p>
      )}
    </div>
  );
}
