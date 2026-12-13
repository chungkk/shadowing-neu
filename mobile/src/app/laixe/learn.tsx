import { useMemo, useState } from "react";
import { LayoutAnimation, View } from "react-native";
import { Stack } from "expo-router";
import { summarize } from "@shared/quiz/types";
import { QuizPage, SetRow, openRun } from "@/components/quiz/QuizParts";
import { Section } from "@/components/SettingsList";
import { C } from "@/lib/theme";
import { learnTree } from "@/lib/quiz/fuehrerschein";
import { useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";

/** Học theo chủ đề: Grundstoff / Zusatzstoff → chủ đề (mở ra xem các chương) */
export default function LearnScreen() {
  const L = useL();
  const { cls } = usePrefs();
  const { stats } = useModule("fuehrerschein");
  const tree = useMemo(() => learnTree(cls), [cls]);
  const [openParts, setOpenParts] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState<string | null>(null);

  const togglePart = (key: string) => {
    LayoutAnimation.easeInEaseOut();
    setOpenParts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <QuizPage>
      <Stack.Screen options={{ title: L(`Học · Hạng ${cls}`, `Lernen · Klasse ${cls}`) }} />
      {tree.map((p) => (
        <Section key={p.key}>
          <SetRow
            first
            title={p.key === "grund" ? L("Phần cơ bản", "Grundstoff") : L(`Phần riêng hạng ${cls}`, `Zusatzstoff ${cls}`)}
            subtitle={L(`${p.title} · ${p.themes.length} chủ đề`, `${p.themes.length} Themen`)}
            summary={summarize(p.ids, stats)}
            open={!!openParts[p.key]}
            onToggle={() => togglePart(p.key)}
            onLesen={() => openRun("fuehrerschein", "lesen", p.key)}
            onUeben={() => openRun("fuehrerschein", "ueben", p.key)}
          />
          {openParts[p.key] &&
            p.themes.map((t) => (
              <View key={t.id}>
                <SetRow
                  title={L(t.vi || t.de, t.de)}
                  subtitle={L(t.vi ? t.de : "", "")}
                  summary={summarize(t.ids, stats)}
                  open={open === t.id}
                  onToggle={() => {
                    LayoutAnimation.easeInEaseOut();
                    setOpen(open === t.id ? null : t.id);
                  }}
                  onLesen={() => openRun("fuehrerschein", "lesen", t.id)}
                  onUeben={() => openRun("fuehrerschein", "ueben", t.id)}
                />
                {open === t.id && (
                  <View style={{ marginLeft: 16, borderLeftWidth: 1, borderLeftColor: C.line }}>
                    {t.chapters.map((c) => (
                      <SetRow
                        key={c.id}
                        title={L(c.vi || c.de, c.de)}
                        subtitle={L(c.vi ? c.de : "", "")}
                        summary={summarize(c.ids, stats)}
                        onLesen={() => openRun("fuehrerschein", "lesen", c.id)}
                        onUeben={() => openRun("fuehrerschein", "ueben", c.id)}
                      />
                    ))}
                  </View>
                )}
              </View>
            ))}
        </Section>
      ))}
    </QuizPage>
  );
}
