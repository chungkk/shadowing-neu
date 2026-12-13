import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { summarize } from "@shared/quiz/types";
import { Row, Section } from "@/components/SettingsList";
import { BigTile, HeroCard, QuizHome, fmt, openRun } from "@/components/quiz/QuizParts";
import { useAuth } from "@/lib/auth";
import { BOGEN_COUNT, classInfo, classQuestionIds } from "@/lib/quiz/fuehrerschein";
import { syncQuiz, useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";

/** Lái xe (mở từ tab Luyện thi): lý thuyết bằng lái Đức mọi hạng */
export default function LaixeScreen() {
  const L = useL();
  const { user } = useAuth();
  const { cls } = usePrefs();
  const mod = useModule("fuehrerschein");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      syncQuiz(user);
    }, [user]),
  );

  const info = classInfo(cls);
  const ids = useMemo(() => classQuestionIds(cls), [cls]);
  const all = summarize(ids, mod.stats);
  const pool = useMemo(() => new Set(ids), [ids]);
  const marked = mod.marked.filter((id) => pool.has(id)).length;
  const lastExam = useMemo(
    () => [...mod.exams, ...mod.remote].sort((a, b) => b.at - a.at).find((e) => e.kind === "random" && e.cls === cls),
    [mod.exams, mod.remote, cls],
  );

  return (
    <QuizHome
      refreshing={refreshing}
      onRefresh={
        user
          ? () => {
              setRefreshing(true);
              syncQuiz(user, { force: true }).finally(() => setRefreshing(false));
            }
          : undefined
      }
    >
      <HeroCard
        title={L("Lái xe", "Führerschein")}
        subtitle={L(
          `${info.vi} · ${info.exam.questions} câu · ${info.exam.minutes} phút · tối đa ${info.exam.maxErrorPoints} điểm lỗi`,
          `${info.exam.questions} Fragen · ${info.exam.minutes} Min. · max. ${info.exam.maxErrorPoints} Fehlerpunkte`,
        )}
        summary={all}
        option={{
          text: L(`Hạng ${cls}`, `Klasse ${cls}`),
          label: L("Đổi hạng bằng và tuỳ chọn", "Klasse und Optionen ändern"),
          onPress: () => router.push({ pathname: "/quiz/settings", params: { module: "fuehrerschein" } }),
        }}
      />

      <View style={{ flexDirection: "row", gap: 12 }}>
        <BigTile icon="book.fill" title={L("Học theo chủ đề", "Lernen nach Themen")} subtitle={L(`${fmt(ids.length)} câu`, `${fmt(ids.length)} Fragen`)} onPress={() => router.push("/laixe/learn")} />
        <BigTile
          primary
          icon="flag.checkered"
          title={L("Thi thử", "Testprüfung")}
          subtitle={
            lastExam
              ? L(`Lần trước: ${lastExam.errorPoints} điểm lỗi`, `Zuletzt: ${lastExam.errorPoints} Fehlerpunkte`)
              : L("Chấm như thi thật", "Wie in der echten Prüfung")
          }
          onPress={() => openRun("fuehrerschein", "exam", "random")}
        />
      </View>

      <Section>
        <Row first icon="xmark.circle" title={L("Câu sai", "Falsche Fragen")} value={count(all.wrong)} onPress={() => openRun("fuehrerschein", "ueben", "wrong")} />
        <Row icon="star" title={L("Câu đánh dấu", "Markierte Fragen")} value={count(marked)} onPress={() => openRun("fuehrerschein", "ueben", "marked")} />
        {cls === "B" && <Row icon="doc.text" title={L("Đề mẫu", "Musterbögen")} value={count(BOGEN_COUNT)} onPress={() => router.push("/laixe/bogen")} />}
        <Row icon="shuffle" title={L("Luyện tất cả", "Alle Fragen üben")} onPress={() => openRun("fuehrerschein", "ueben", "all")} />
        <Row icon="chart.bar" title={L("Thống kê", "Statistik")} onPress={() => router.push({ pathname: "/quiz/stats", params: { module: "fuehrerschein" } })} />
      </Section>
    </QuizHome>
  );
}

const count = (n: number) => (n ? String(n) : undefined);
