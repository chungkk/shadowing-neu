import { useCallback, useMemo } from "react";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { ScrollView, View } from "react-native";
import { GRAMMAR_ROADMAP, ROADMAP_ORDER, nextInRoadmap } from "@content/grammar/roadmap";
import { summarize } from "@shared/quiz/types";
import { finishedLessons } from "@/components/LessonCards";
import { Row, Section } from "@/components/SettingsList";
import { fmt } from "@/components/quiz/QuizParts";
import { styles } from "@/components/ui";
import type { User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { classQuestionIds } from "@/lib/quiz/fuehrerschein";
import { getSet, getState } from "@/lib/quiz/lid";
import { syncQuiz, useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";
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

/** Luyện thi: Leben in Deutschland · Lái xe (bang / hạng đang chọn; đã làm câu nào thì hiện số câu đã làm). Thêm kỳ thi mới = thêm một Row */
function ExamsSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  const L = useL();
  const { cls, state, stateChosen } = usePrefs();
  const laixe = useModule("fuehrerschein");
  const lid = useModule("lid");

  useFocusEffect(
    useCallback(() => {
      syncQuiz(user);
    }, [user]),
  );

  const laixeIds = useMemo(() => classQuestionIds(cls), [cls]);
  const lidIds = useMemo(() => getSet("hoc", state)!.ids, [state]);
  const progress = (ids: string[], stats: typeof lid.stats) => {
    const { done, total } = summarize(ids, stats);
    return done ? `${fmt(done)}/${fmt(total)}` : L(`${fmt(total)} câu`, `${fmt(total)} Fragen`);
  };
  return (
    <Section title={t("tools.exams")}>
      <Row
        first
        icon="building.columns"
        title="Leben in Deutschland"
        subtitle={stateChosen ? getState(state)!.name : undefined}
        value={progress(lidIds, lid.stats)}
        onPress={() => router.push("/lid")}
      />
      <Row
        icon="car"
        title={L("Lý thuyết lái xe", "Führerschein")}
        subtitle={L(`Hạng ${cls}`, `Klasse ${cls}`)}
        value={progress(laixeIds, laixe.stats)}
        onPress={() => router.push("/laixe")}
      />
    </Section>
  );
}

/** Tiện ích (mở từ tab Thêm): tra cứu tiếng Đức, rồi Luyện thi. Thêm tiện ích mới = thêm một Row trong ToolsSection */
export default function ToolsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("more.tools") }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, paddingBottom: 48, gap: 20 }}>
        {ready && (
          <>
            <ToolsSection user={user} />
            <ExamsSection user={user} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
