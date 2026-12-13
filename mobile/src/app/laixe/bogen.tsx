import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Stack } from "expo-router";
import { Text } from "@/components/Text";
import { ProgressBar, QuizPage, openRun } from "@/components/quiz/QuizParts";
import { Segmented } from "@/components/ui";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { C, R, alpha } from "@/lib/theme";
import { BOGEN_COUNT } from "@/lib/quiz/fuehrerschein";
import { useModule } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";

const GAP = 10;
type BogenMode = "exam" | "ueben" | "lesen";

/** 99 đề mẫu chính thức hạng B — hỗ trợ Thi thử, Luyện và Đọc + 3 chấm lịch sử gần nhất */
export default function BogenScreen() {
  const L = useL();
  const { width, tablet } = useLayout();
  // Ô vuông lấp kín bề ngang: 5 cột trên điện thoại, nhiều hơn khi màn rộng
  const inner = Math.min(width - 2 * (tablet ? 24 : 16), CONTENT_MAX);
  const cols = Math.max(4, Math.floor((inner + GAP) / (62 + GAP)));
  const cell = Math.floor((inner - GAP * (cols - 1)) / cols);
  const { exams, remote } = useModule("fuehrerschein");
  const [mode, setMode] = useState<BogenMode>("exam");

  const progress = useMemo(() => {
    const m = new Map<string, { passed: boolean; errorPoints: number; last: boolean[]; everPassed: boolean }>();
    for (const e of [...exams, ...remote].sort((a, b) => b.at - a.at)) {
      if (e.kind !== "bogen") continue;
      const cur = m.get(e.ref);
      if (!cur) {
        m.set(e.ref, { passed: e.passed, errorPoints: e.errorPoints, last: [e.passed], everPassed: e.passed });
      } else {
        if (cur.last.length < 3) cur.last.push(e.passed);
        if (e.passed) cur.everPassed = true;
      }
    }
    return m;
  }, [exams, remote]);

  const passedCount = useMemo(() => {
    let n = 0;
    for (const v of progress.values()) if (v.everPassed) n++;
    return n;
  }, [progress]);

  return (
    <QuizPage>
      <Stack.Screen options={{ title: L("Đề mẫu hạng B", "Musterbögen Klasse B") }} />
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <Text style={{ flexShrink: 1, color: C.muted, fontSize: 14 }}>{L("30 câu · 45 phút · tối đa 10 điểm lỗi", "30 Fragen · 45 Min. · max. 10 Fehlerpunkte")}</Text>
          <Text style={{ color: C.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
            {L("Đậu", "Bestanden")} {passedCount}/{BOGEN_COUNT}
          </Text>
        </View>
        <ProgressBar ok={passedCount} wrong={0} total={BOGEN_COUNT} />
      </View>

      <Segmented<BogenMode>
        options={[
          ["exam", L("Thi thử", "Prüfung")],
          ["ueben", L("Luyện", "Üben")],
          ["lesen", L("Đọc", "Lesen")],
        ]}
        value={mode}
        onChange={setMode}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {Array.from({ length: BOGEN_COUNT }, (_, i) => {
          const n = String(i + 1);
          const r = progress.get(n);
          return (
            <Pressable
              key={n}
              onPress={() => openRun("fuehrerschein", mode, `bogen:${n}`)}
              accessibilityRole="button"
              accessibilityLabel={`${L("Đề", "Bogen")} ${n}${r ? `, ${r.errorPoints} ${L("điểm lỗi", "Fehlerpunkte")}` : ""}`}
              style={({ pressed }) => ({
                width: cell,
                height: 64,
                borderRadius: R.md,
                borderWidth: 1,
                borderColor: r ? alpha(r.passed ? C.ok : C.red, 0.35) : C.line,
                backgroundColor: r ? (r.passed ? C.okSoft : C.redSoft) : C.card,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 17, fontVariant: ["tabular-nums"] }}>{n}</Text>
              {r ? (
                <View style={{ alignItems: "center", gap: 2 }}>
                  <Text style={{ color: C.muted, fontSize: 10, fontWeight: "700" }}>{r.errorPoints} FP</Text>
                  <View style={{ flexDirection: "row", gap: 3 }}>
                    {r.last.map((ok, k) => (
                      <View
                        key={k}
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: ok ? C.ok : C.red,
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </QuizPage>
  );
}
