import { useState } from "react";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import { LayoutAnimation } from "react-native";
import { summarize } from "@shared/quiz/types";
import { Section } from "@/components/SettingsList";
import { QuizPage, SetRow, openRun } from "@/components/quiz/QuizParts";
import { CATEGORIES, generalIds, getSet, getState, listSets, stateIds } from "@/lib/quiz/lid";
import { useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";
import { WAPPEN } from "@/lib/quiz/wappen";

/**
 * Học Leben in Deutschland:
 * - 300 câu chung toàn Đức, xổ ra 3 chủ đề BAMF + 10 bộ 30 câu
 * - 10 câu riêng của bang đang chọn
 */
export default function LidLearnScreen() {
  const L = useL();
  const { state } = usePrefs();
  const { stats } = useModule("lid");
  const st = getState(state)!;
  const [open, setOpen] = useState(false);

  const toggle = () => {
    LayoutAnimation.easeInEaseOut();
    setOpen((p) => !p);
  };

  const general = generalIds();

  return (
    <QuizPage>
      <Stack.Screen options={{ title: L("Học theo chủ đề", "Lernen nach Themen") }} />

      <Section>
        <SetRow
          first
          title={L(`${general.length} câu chung`, `${general.length} allgemeine Fragen`)}
          subtitle={L("Theo chủ đề hoặc từng bộ 30 câu", "Nach Themen oder in Sätzen zu 30")}
          summary={summarize(general, stats)}
          open={open}
          onToggle={toggle}
          onLesen={() => openRun("lid", "lesen", "tat-ca")}
          onUeben={() => openRun("lid", "ueben", "tat-ca")}
        />
        {open && (
          <>
            {CATEGORIES.map((cat) => {
              const s = getSet(cat.key, state);
              if (!s) return null;
              return (
                <SetRow
                  key={cat.key}
                  title={L(cat.vi, cat.de)}
                  subtitle={L(cat.de, "")}
                  summary={summarize(s.ids, stats)}
                  onLesen={() => openRun("lid", "lesen", cat.key)}
                  onUeben={() => openRun("lid", "ueben", cat.key)}
                />
              );
            })}
            {listSets().map((set) => (
              <SetRow
                key={set.id}
                title={L(`Câu ${set.from}–${set.to}`, `Fragen ${set.from}–${set.to}`)}
                summary={summarize(set.ids, stats)}
                onLesen={() => openRun("lid", "lesen", set.id)}
                onUeben={() => openRun("lid", "ueben", set.id)}
              />
            ))}
          </>
        )}
      </Section>

      <Section>
        <SetRow
          first
          leading={WAPPEN[st.code] ? <Image source={WAPPEN[st.code]} style={{ width: 22, height: 26 }} contentFit="contain" /> : undefined}
          title={L(`10 câu của ${st.name}`, `10 Fragen zu ${st.name}`)}
          summary={summarize(stateIds(state), stats)}
          onLesen={() => openRun("lid", "lesen", "state")}
          onUeben={() => openRun("lid", "ueben", "state")}
        />
      </Section>
    </QuizPage>
  );
}
