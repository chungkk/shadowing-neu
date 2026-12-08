"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Button, ButtonLink } from "@/components/ui/Button";

/**
 * Thêm bài ngay tại thẻ video của trang kênh: chọn cấp độ → bấm "Thêm bài", không rời trang.
 * Gọi API (không dùng server action: action chạy lần lượt từng cái) nên thêm được nhiều video cùng lúc.
 * Cấp độ mặc định = cấp độ của bài vừa thêm gần nhất. Bài được đăng luôn, bật Dictation — giống mặc định của form.
 */
export default function QuickAdd({
  videoId,
  podcast,
  title,
  levels,
  editHref,
}: {
  videoId?: string;
  podcast?: { channelId: number; guid: string }; // tập podcast của kênh podcast đã lưu
  title: string;
  levels: readonly string[];
  editHref: string;
}) {
  const router = useRouter();
  const [lastLevel, setLastLevel] = useLocalStorage("admin-quick-add-level", levels[0]);
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const level = picked ?? (levels.includes(lastLevel) ? lastLevel : levels[0]);

  const add = async () => {
    setPicked(level); // giữ nguyên cấp độ của thẻ này khi thẻ khác đổi mặc định
    setLastLevel(level);
    setAdding(true);
    setError("");
    try {
      await clientApi("/lessons", { method: "POST", body: podcast ? { ...podcast, title, level } : { videoId, title, level } });
      router.refresh(); // thẻ chuyển sang "Đã có bài"; nút giữ trạng thái đang thêm tới lúc đó
    } catch (e) {
      setError((e as Error).message);
      setAdding(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-1.5">
      {error && (
        <p role="alert" className="alert alert-err text-xs">
          {error}
        </p>
      )}
      <div className="flex items-center gap-1.5">
        <select className="input w-auto py-1 text-sm" aria-label={`Cấp độ: ${title}`} value={level} disabled={adding} onChange={(e) => setPicked(e.target.value)}>
          {levels.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        {!adding && (
          <ButtonLink href={editHref} variant="ghost" size="sm" className="ml-auto" title="Mở form để xem / sửa phụ đề trước khi lưu">
            Soạn kỹ
          </ButtonLink>
        )}
        <Button variant="primary" size="sm" className={adding ? "ml-auto" : ""} disabled={adding} onClick={add}>
          {adding ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
          {adding ? "Đang thêm…" : "Thêm bài"}
        </Button>
      </div>
    </div>
  );
}
