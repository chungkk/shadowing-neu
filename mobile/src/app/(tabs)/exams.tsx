import { useCallback, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { summarize } from "@shared/quiz/types";
import { ProgressBar, QuizHome, fmt } from "@/components/quiz/QuizParts";
import { Text } from "@/components/Text";
import { IconBubble, PageHeader, pressScale } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { classQuestionIds } from "@/lib/quiz/fuehrerschein";
import { getSet, getState } from "@/lib/quiz/lid";
import { syncQuiz, useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";
import { C, R } from "@/lib/theme";

/** Tab Luyện thi: chọn kỳ thi rồi mới vào màn riêng của từng phần. Thêm kỳ thi mới = thêm một ExamCard. */
export default function ExamsTab() {
  const L = useL();
  const { user } = useAuth();
  const { cls, state, stateChosen } = usePrefs();
  const laixe = useModule("fuehrerschein");
  const lid = useModule("lid");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      syncQuiz(user);
    }, [user]),
  );

  const laixeIds = useMemo(() => classQuestionIds(cls), [cls]);
  const lidIds = useMemo(() => getSet("hoc", state)!.ids, [state]);

  return (
    <QuizHome
      tab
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
      <PageHeader title={L("Luyện thi", "Prüfungen")} />
      <ExamCard
        icon="building.columns.fill"
        title="Leben in Deutschland"
        subtitle={[stateChosen ? getState(state)!.name : "", L(`${fmt(lidIds.length)} câu`, `${fmt(lidIds.length)} Fragen`)].filter(Boolean).join(" · ")}
        summary={summarize(lidIds, lid.stats)}
        href="/lid"
      />
      <ExamCard
        icon="car.fill"
        title={L("Lái xe", "Führerschein")}
        subtitle={L(`Hạng ${cls} · ${fmt(laixeIds.length)} câu`, `Klasse ${cls} · ${fmt(laixeIds.length)} Fragen`)}
        summary={summarize(laixeIds, laixe.stats)}
        href="/laixe"
      />
    </QuizHome>
  );
}

/** Thẻ một kỳ thi: biểu tượng · tên + một dòng · mũi tên; đã học thì thêm thanh tiến độ */
function ExamCard({
  icon,
  title,
  subtitle,
  summary,
  href,
}: {
  icon: SFSymbol;
  title: string;
  subtitle: string;
  summary: { total: number; done: number; ok: number; wrong: number };
  href: Href;
}) {
  const L = useL();
  const progress = summary.done > 0 ? `${fmt(summary.done)} / ${fmt(summary.total)}` : "";
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push(href);
      }}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, progress && L(`đã làm ${progress}`, `${progress} bearbeitet`)].filter(Boolean).join(", ")}
      style={({ pressed }) => [
        { borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.card2 : C.card, padding: 16, gap: 14 },
        pressScale(pressed),
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <IconBubble name={icon} size={48} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: C.text, fontSize: 18, fontWeight: "700", lineHeight: 23 }}>{title}</Text>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{subtitle}</Text>
        </View>
        <SymbolView name="chevron.right" size={14} tintColor={C.muted} weight="semibold" />
      </View>
      {!!progress && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
          </View>
          <Text style={{ color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>{progress}</Text>
        </View>
      )}
    </Pressable>
  );
}
