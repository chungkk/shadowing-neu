"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Library, Plus, X } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { LESSON_PRICE, type LockInfo } from "@/lib/lesson-lock";
import { emitPoints } from "@/lib/points";
import { lessonPath } from "@/lib/slug";
import { useConfirm } from "./ConfirmDialog";
import { Button, buttonVariants, IconButton } from "./ui/Button";

const fmt = (n: number) => n.toLocaleString("vi-VN");

type Addable = { id: number; title: string; slug: string; locked?: boolean; ownSlug?: string };
type Store = { picksLeft: number; busyId: number | null; add: (l: Addable) => void };
const StoreContext = createContext<Store | null>(null);

/** Đang ở trong kho (đã đăng nhập) → thẻ bài có nút thêm vào thư viện; ngoài kho: null */
export const useLessonStore = () => useContext(StoreContext);

/** Bọc lưới bài của kho: mỗi thẻ có nút "Thêm". Thêm xong bài rời kho, thanh dưới cùng báo và dẫn vào học */
export default function LessonStore({ lock, children }: { lock: LockInfo; children: ReactNode }) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const [note, setNote] = useState<{ error: string } | { added: Addable } | null>(null);

  const add = async (l: Addable) => {
    setNote(null);
    if (l.locked) {
      const free = lock.picksLeft > 0;
      if (!free && lock.points < LESSON_PRICE) {
        setNote({ error: `Cần ${fmt(LESSON_PRICE)} Exp để thêm bài, bạn đang có ${fmt(lock.points)}. Chép chính tả ở các bài trong thư viện để tích thêm nhé.` });
        return;
      }
      const ok = await ask({
        title: free ? "Chọn bài này làm bài miễn phí?" : `Dùng ${fmt(LESSON_PRICE)} Exp thêm bài này?`,
        text: free
          ? `“${l.title}”. Bạn còn ${lock.picksLeft} lượt chọn, chọn rồi thì không đổi sang bài khác được.`
          : `“${l.title}”. Bạn đang có ${fmt(lock.points)} Exp, thêm xong còn ${fmt(lock.points - LESSON_PRICE)}.`,
        ok: "Thêm vào thư viện",
        icon: <Library className="size-5" />,
      });
      if (!ok) return;
    }
    setBusyId(l.id);
    try {
      const r = await clientApi<{ lock: LockInfo }>(`/lessons/${l.id}/unlock`, { method: "POST" });
      emitPoints({ total: r.lock.points });
      setNote({ added: l });
      startRefresh(() => router.refresh()); // server trả lại kho không còn bài này
    } catch (e) {
      setNote({ error: (e as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <StoreContext.Provider value={{ picksLeft: lock.picksLeft, busyId: refreshing && note && "added" in note ? note.added.id : busyId, add }}>
      {children}
      {note && (
        <div
          role={"error" in note ? "alert" : "status"}
          className="card sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 p-3 shadow-lg lg:bottom-4"
        >
          {"error" in note ? (
            <p className="min-w-0 flex-1 text-sm">{note.error}</p>
          ) : (
            <>
              <p className="min-w-0 flex-1 text-sm">
                Đã thêm <b className="line-clamp-1">{note.added.title}</b>
              </p>
              <Link href={lessonPath(note.added.slug)} className={buttonVariants({ variant: "primary", className: "shrink-0" })}>
                Vào học
              </Link>
            </>
          )}
          <IconButton type="button" aria-label="Đóng" onClick={() => setNote(null)} className="shrink-0">
            <X className="size-4" />
          </IconButton>
        </div>
      )}
      {dialog}
    </StoreContext.Provider>
  );
}

/** Nút thêm trên thẻ bài trong kho */
export function AddButton({ l, className = "" }: { l: Addable; className?: string }) {
  const store = useLessonStore();
  if (!store) return null;
  if (l.ownSlug)
    return (
      <Button type="button" size="sm" disabled className={className}>
        <Check className="size-4 shrink-0" aria-hidden /> Đã có trong thư viện
      </Button>
    );
  const busy = store.busyId === l.id;
  const price = l.locked && store.picksLeft === 0 ? ` · ${fmt(LESSON_PRICE)} Exp` : "";
  return (
    <Button type="button" size="sm" disabled={store.busyId !== null} onClick={() => store.add(l)} aria-label={`Thêm “${l.title}” vào thư viện${price}`} className={`hit-44 ${className}`}>
      <Plus className="size-4 shrink-0" aria-hidden /> {busy ? "Đang thêm…" : `Thêm${price}`}
    </Button>
  );
}
