import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { pickFirstLesson } from "@shared/first-lesson";
import type { LessonSummary, ProgressSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { closeFirstLesson, pinFirstLesson, useNewcomer } from "@/lib/onboarding";
import { C } from "@/lib/theme";
import { LessonRow } from "./LessonCards";
import { DISPLAY, Text } from "./Text";
import { Button, Card } from "./ui";

/** Tab Tiếng Đức, chỉ với người mới: 1 bài dễ đúng trình độ. Ở lại tới khi học xong 1 bài hoặc bấm ✕ */
export function FirstLessonCard({ lessons, progressOf, ready }: { lessons: LessonSummary[] | null; progressOf: Map<string, ProgressSummary>; ready: boolean }) {
  const { t } = useI18n();
  const { ready: authReady } = useAuth();
  const me = useNewcomer();
  const level = me?.level ?? "A1"; // bấm Bỏ qua → coi như mới bắt đầu
  const pinned = me?.lessonId;
  const show = !!me && !me.cardDone && (me.goal ?? "de") === "de" && authReady && ready;
  const lesson = useMemo(() => {
    if (!show || !lessons) return undefined;
    return lessons.find((l) => l.id === pinned) ?? pickFirstLesson(lessons, level);
  }, [show, lessons, pinned, level]);
  if (!lesson) return null;
  const p = progressOf.get(`/lesson/${lesson.id}`);
  const started = pinned === lesson.id;
  // Đăng nhập vào tài khoản đã học bài khác từ trước → không phải người mới
  if (!started && progressOf.size > 0) return null;

  const open = () => {
    pinFirstLesson(lesson.id);
    router.push(`/lesson/${lesson.id}`);
  };
  return (
    <Card style={{ width: "100%", maxWidth: CONTENT_MAX }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text accessibilityRole="header" style={{ color: C.text, fontFamily: DISPLAY, fontSize: 19, fontWeight: "800", letterSpacing: -0.3 }}>
            {t(started ? "first.resume" : "first.title")}
          </Text>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{t("first.sub")}</Text>
        </View>
        <Pressable onPress={closeFirstLesson} hitSlop={14} accessibilityRole="button" accessibilityLabel={t("first.close")}>
          <SymbolView name="xmark" size={15} tintColor={C.muted} weight="semibold" />
        </Pressable>
      </View>
      <LessonRow l={lesson} p={p} onPress={open} />
      <Button title={t(started ? "first.continue" : "first.start")} variant="primary" onPress={open} />
      {level === "A1" && !started && (
        <Pressable
          onPress={() => router.push("/deck/goethe-a1")}
          accessibilityRole="button"
          style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "700" }}>{t("first.words")}</Text>
        </Pressable>
      )}
    </Card>
  );
}
