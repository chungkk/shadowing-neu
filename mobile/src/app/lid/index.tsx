import { useCallback, useMemo, useState } from "react";
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { summarize } from "@shared/quiz/types";
import { Row, Section } from "@/components/SettingsList";
import { Text } from "@/components/Text";
import { BigTile, HeroCard, QuizHome, openRun } from "@/components/quiz/QuizParts";
import { useAuth } from "@/lib/auth";
import { EXAM, EXAM_TOTAL, getSet, getState, stateIds } from "@/lib/quiz/lid";
import { syncQuiz, useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";
import { WAPPEN } from "@/lib/quiz/wappen";
import { C, R } from "@/lib/theme";

/** Leben in Deutschland (mở từ tab Luyện thi): 300 câu chung + 10 câu của bang, thi thử 33 câu */
export default function LidScreen() {
  const L = useL();
  const { user } = useAuth();
  const { state, stateChosen } = usePrefs();
  const mod = useModule("lid");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      syncQuiz(user);
    }, [user]),
  );

  const st = getState(state)!;
  const pool = useMemo(() => getSet("hoc", state)!.ids, [state]);
  const stIds = useMemo(() => stateIds(state), [state]);
  const all = summarize(pool, mod.stats);
  const poolSet = useMemo(() => new Set(pool), [pool]);
  const marked = mod.marked.filter((id) => poolSet.has(id)).length;
  const lastExam = useMemo(
    () => [...mod.exams, ...mod.remote].sort((a, b) => b.at - a.at)[0],
    [mod.exams, mod.remote],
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
        title="Leben in Deutschland"
        subtitle={L(`${EXAM_TOTAL} câu · ${EXAM.minutes} phút · đậu từ ${EXAM.pass} câu`, `${EXAM_TOTAL} Fragen · ${EXAM.minutes} Min. · bestanden ab ${EXAM.pass}`)}
        summary={all}
        option={{
          text: st.name,
          label: L("Đổi bang và tuỳ chọn", "Bundesland und Optionen ändern"),
          icon: WAPPEN[st.code] ? <Image source={WAPPEN[st.code]} style={{ width: 16, height: 18 }} contentFit="contain" /> : undefined,
          onPress: () => router.push({ pathname: "/quiz/settings", params: { module: "lid" } }),
        }}
      />

      {!stateChosen && (
        <Pressable
          onPress={() => router.push({ pathname: "/quiz/settings", params: { module: "lid" } })}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 14,
            borderRadius: R.lg,
            backgroundColor: pressed ? C.card2 : C.accentSoft,
          })}
        >
          <SymbolView name="mappin.and.ellipse" size={22} tintColor={C.accentText} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>
              {L("Chọn bang bạn đang sống", "Wähle dein Bundesland")}
            </Text>
            <Text style={{ color: C.muted, fontSize: 13 }}>
              {L("Đề thi có 3 câu riêng của bang.", "3 Prüfungsfragen betreffen dein Bundesland.")}
            </Text>
          </View>
          <SymbolView name="chevron.right" size={14} tintColor={C.accentText} weight="semibold" />
        </Pressable>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        <BigTile icon="book.fill" title={L("Học theo chủ đề", "Lernen nach Themen")} subtitle={L(`${pool.length} câu`, `${pool.length} Fragen`)} onPress={() => router.push("/lid/learn" as Href)} />
        <BigTile
          primary
          icon="flag.checkered"
          title={L("Thi thử", "Testprüfung")}
          subtitle={
            lastExam
              ? L(`Lần trước: ${lastExam.correct}/${lastExam.total}`, `Zuletzt: ${lastExam.correct}/${lastExam.total}`)
              : L("Chấm như thi thật", "Wie in der echten Prüfung")
          }
          onPress={() => openRun("lid", "exam", "random")}
        />
      </View>

      <Section>
        <Row first icon="xmark.circle" title={L("Câu sai", "Falsche Fragen")} value={count(all.wrong)} onPress={() => openRun("lid", "ueben", "wrong")} />
        <Row icon="star" title={L("Câu đánh dấu", "Markierte Fragen")} value={count(marked)} onPress={() => openRun("lid", "ueben", "marked")} />
        <Row icon="mappin.and.ellipse" title={L(`Câu của ${st.name}`, `Fragen zu ${st.name}`)} value={count(stIds.length)} onPress={() => openRun("lid", "ueben", "state")} />
        <Row icon="chart.bar" title={L("Thống kê", "Statistik")} onPress={() => router.push({ pathname: "/quiz/stats", params: { module: "lid" } })} />
      </Section>
    </QuizHome>
  );
}

const count = (n: number) => (n ? String(n) : undefined);
