import { useState } from "react";
import { Alert } from "react-native";
import { LESSON_PRICE, type LockInfo } from "@shared/lesson-lock";
import type { AddLesson } from "@/components/LessonCards";
import { api, type LessonSummary } from "./api";
import { useAuth } from "./auth";
import { showError } from "./dialogs";
import { useI18n } from "./i18n";
import { setPointsTotal, usePoints } from "./points";

/** Thêm bài vào thư viện ngay từ thẻ trong kho; khách → undefined (không có nút). `reload` tải lại danh sách để bài rời kho */
export function useAddLesson(picksLeft: number, reload: () => Promise<unknown>): AddLesson | undefined {
  const { t } = useI18n();
  const { user } = useAuth();
  const points = usePoints(user?.id) ?? 0;
  const [busyId, setBusyId] = useState<number | null>(null);
  if (!user) return undefined;
  const fmt = (n: number) => n.toLocaleString("vi-VN");

  const save = async (l: LessonSummary) => {
    setBusyId(l.id);
    try {
      const r = await api<{ lock: LockInfo }>(`/lessons/${l.id}/unlock`, { method: "POST" });
      setPointsTotal(user.id, r.lock.points);
      await reload();
    } catch (e) {
      showError(e as Error);
    } finally {
      setBusyId(null);
    }
  };
  const add = (l: LessonSummary) => {
    if (l.access !== "locked") return void save(l); // admin, bài học thử: không tốn gì nên khỏi hỏi
    if (!picksLeft && points < LESSON_PRICE) return Alert.alert(t("lock.needMore", { n: fmt(LESSON_PRICE - points) }), t("lock.short"));
    Alert.alert(l.title, picksLeft ? t("lock.pickConfirm", { n: picksLeft }) : t("lock.buyConfirm", { price: fmt(LESSON_PRICE), points: fmt(points) }), [
      { text: t("cancel"), style: "cancel" },
      { text: t("lock.unlock"), onPress: () => void save(l) },
    ]);
  };
  return { picksLeft, busyId, add };
}
