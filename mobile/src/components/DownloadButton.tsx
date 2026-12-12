import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";
import type { LessonSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { confirmDestructive, showError } from "@/lib/dialogs";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { canDownload, cancelDownload, downloadLesson, removeOffline, useOffline } from "@/lib/offline";
import { C } from "@/lib/theme";
import { Text } from "./Text";

/**
 * Nút tải bài podcast về máy: mũi tên = tải · % = đang tải (chạm để huỷ) · dấu tích = đã tải (chạm để xoá khỏi máy).
 * `card`: nút tròn nền tối nằm trên ảnh bài; mặc định: icon trên thanh tiêu đề màn học.
 */
export function DownloadButton({ lesson, card = false }: { lesson: Pick<LessonSummary, "id" | "title" | "audioUrl" | "access">; card?: boolean }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const me = user?.id ?? null;
  const st = useOffline(lesson.id, me);
  if (st === false && !canDownload(lesson)) return null;

  const press = () => {
    if (typeof st === "number") return cancelDownload(lesson.id, me);
    if (st) {
      return confirmDestructive(t("offline.removeTitle"), t("offline.removeBody", { title: lesson.title }), t("delete"), () => removeOffline(lesson.id, me));
    }
    haptic.select();
    downloadLesson(lesson.id, me).then(
      () => {},
      (e: Error) => showError(e, t("offline.failed")),
    );
  };

  const color = card ? "#fff" : C.link;
  return (
    <Pressable
      onPress={press}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={typeof st === "number" ? t("offline.downloading", { p: st }) : st ? t("offline.downloaded") : t("offline.download")}
      style={({ pressed }) => [
        { minWidth: 28, height: 28, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 },
        card && { borderRadius: 14, paddingHorizontal: 4, backgroundColor: "rgba(0,0,0,0.75)" },
      ]}
    >
      {typeof st === "number" ? (
        <Text style={{ color, fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{st}%</Text>
      ) : (
        <SymbolView
          name={st ? "checkmark.circle.fill" : card ? "arrow.down" : "arrow.down.circle"}
          size={card ? (st ? 18 : 14) : 21}
          tintColor={st && !card ? C.okText : color}
          weight="semibold"
        />
      )}
    </Pressable>
  );
}
