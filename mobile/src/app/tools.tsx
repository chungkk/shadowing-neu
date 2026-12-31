import { useMemo } from "react";
import { Stack, router, type Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { GRAMMAR_ROADMAP, ROADMAP_ORDER, nextInRoadmap } from "@content/grammar/roadmap";
import { finishedLessons } from "@/components/LessonCards";
import { Row, Section } from "@/components/SettingsList";
import { styles } from "@/components/ui";
import type { User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { useGrammar } from "@/lib/useGrammar";

/** Dòng "Bài đã học xong · số bài" (chỉ khi đã đăng nhập: khách không có tiến độ trên server) */
function FinishedRow() {
  const { t } = useI18n();
  const { all, ownLessons, progressOf } = useLibrary();
  const n = useMemo(() => finishedLessons([...all, ...ownLessons], progressOf).length, [all, ownLessons, progressOf]);
  return <Row icon="checkmark.circle" title={t("finished.title")} value={n ? String(n) : undefined} onPress={() => router.push("/finished" as Href)} />;
}

/** Tiện ích: Tra từ · Bài đã học xong · Ngữ pháp (tiến độ trình độ đang học dở theo lộ trình) · Từ vựng (sổ từ, bộ từ) · Thống kê (cần tài khoản) */
function ToolsSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  const { done } = useGrammar();
  const next = nextInRoadmap(done);
  const step = GRAMMAR_ROADMAP.find((s) => next && s.slugs.includes(next));
  const slugs = step?.slugs ?? ROADMAP_ORDER;
  const count = `${slugs.filter((s) => done.has(s)).length}/${slugs.length}`;
  return (
    <Section>
      <Row first icon="magnifyingglass" title={t("lookup.title")} onPress={() => router.push("/lookup")} />
      {user && <FinishedRow />}
      <Row icon="text.book.closed" title={t("lessons.grammar")} value={step ? `${step.level} · ${count}` : count} onPress={() => router.push("/grammar")} />
      <Row icon="character.book.closed" title={t("tabs.vocab")} value={t("lessons.vocabSub")} onPress={() => router.push("/vocab")} />
      {user && <Row icon="chart.bar" title={t("stats.title")} onPress={() => router.push("/stats")} />}
    </Section>
  );
}

/** Tiện ích (mở từ tab Thêm). Thêm tiện ích mới = thêm một Row trong ToolsSection */
export default function ToolsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("more.tools") }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, paddingBottom: 48 }}>
        {ready && <ToolsSection user={user} />}
      </ScrollView>
    </View>
  );
}
