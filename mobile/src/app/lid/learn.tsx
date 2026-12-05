import { useState, type ReactNode } from "react";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import { LayoutAnimation, Pressable, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { summarize } from "@shared/quiz/types";
import { Text } from "@/components/Text";
import { Group, ProgressBar, QuizPage, SmallBtn, openRun } from "@/components/quiz/QuizParts";
import { CATEGORIES, generalIds, getSet, getState, listSets, stateIds } from "@/lib/quiz/lid";
import { useModule, usePrefs } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";
import { WAPPEN } from "@/lib/quiz/wappen";
import { C } from "@/lib/theme";

type Summary = ReturnType<typeof summarize>;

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
  const sets = listSets();

  return (
    <QuizPage>
      <Stack.Screen options={{ title: L("Chủ đề & Bộ câu hỏi", "Themen & Sätze") }} />

      <Group title={L(`${general.length} câu chung toàn Đức`, `${general.length} allgemeine Fragen`)}>
        <PartHeader
          open={open}
          onToggle={toggle}
          title={L(`Toàn bộ ${general.length} câu chung`, `Alle ${general.length} allgemeinen Fragen`)}
          subtitle={L(`3 chủ đề BAMF · ${sets.length} bộ × 30 câu`, `3 Themenbereiche · ${sets.length} Sätze × 30 Fragen`)}
          summary={summarize(general, stats)}
          onLesen={() => openRun("lid", "lesen", "tat-ca")}
          onUeben={() => openRun("lid", "ueben", "tat-ca")}
        />
        {open && (
          <>
            {CATEGORIES.map((cat) => {
              const s = getSet(cat.key, state);
              if (!s) return null;
              return (
                <ChildRow
                  key={cat.key}
                  title={L(cat.vi, cat.de)}
                  subtitle={L(`${cat.de} · ${s.ids.length}`, `${s.ids.length} Fragen`)}
                  summary={summarize(s.ids, stats)}
                  onLesen={() => openRun("lid", "lesen", cat.key)}
                  onUeben={() => openRun("lid", "ueben", cat.key)}
                />
              );
            })}
            {sets.map((set) => (
              <ChildRow
                key={set.id}
                title={L(`Bộ ${set.id} · câu ${set.from}–${set.to}`, `Satz ${set.id} · Fragen ${set.from}–${set.to}`)}
                summary={summarize(set.ids, stats)}
                onLesen={() => openRun("lid", "lesen", set.id)}
                onUeben={() => openRun("lid", "ueben", set.id)}
              />
            ))}
          </>
        )}
      </Group>

      <Group title={L(`10 câu theo bang · ${st.name}`, `10 Landesfragen · ${st.name}`)}>
        <PartHeader
          leading={
            WAPPEN[st.code] ? <Image source={WAPPEN[st.code]} style={{ width: 22, height: 26 }} contentFit="contain" /> : undefined
          }
          title={L(`10 câu của ${st.name}`, `10 Fragen · ${st.name}`)}
          subtitle={`${L("Thủ phủ", "Hauptstadt")}: ${st.capital}`}
          summary={summarize(stateIds(state), stats)}
          onLesen={() => openRun("lid", "lesen", "state")}
          onUeben={() => openRun("lid", "ueben", "state")}
        />
      </Group>
    </QuizPage>
  );
}

/** Dòng đầu nhóm: chạm để xổ / thu (nếu có), kèm tiến độ và nút Lesen / Üben cho cả nhóm */
function PartHeader({
  leading,
  open,
  onToggle,
  title,
  subtitle,
  summary,
  onLesen,
  onUeben,
}: {
  leading?: ReactNode;
  open?: boolean;
  onToggle?: () => void;
  title: string;
  subtitle: string;
  summary: Summary;
  onLesen: () => void;
  onUeben: () => void;
}) {
  return (
    <View style={{ padding: 14, gap: 8 }}>
      <Pressable
        onPress={onToggle ?? onUeben}
        accessibilityRole="button"
        accessibilityState={onToggle ? { expanded: open } : undefined}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.75 : 1 })}
      >
        {leading}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>{subtitle}</Text>
        </View>
        {onToggle && <SymbolView name={open ? "chevron.down" : "chevron.right"} size={13} tintColor={C.muted} weight="semibold" />}
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
          <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
            {summary.done}/{summary.total} · ✓ {summary.ok} · ✗ {summary.wrong}
          </Text>
        </View>
        <SmallBtn title="Lesen" onPress={onLesen} />
        <SmallBtn title="Üben" primary onPress={onUeben} />
      </View>
    </View>
  );
}

/** Dòng con gọn: tên + thanh tiến độ một hàng với nút Lesen / Üben */
function ChildRow({
  leading,
  title,
  subtitle,
  summary,
  onLesen,
  onUeben,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  summary: Summary;
  onLesen: () => void;
  onUeben: () => void;
}) {
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.border, padding: 14, gap: 8 }}>
      <Pressable onPress={onUeben} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {leading}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{title}</Text>
          {!!subtitle && <Text style={{ color: C.muted, fontSize: 13 }}>{subtitle}</Text>}
        </View>
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
        </View>
        <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {summary.done}/{summary.total}
        </Text>
        <SmallBtn title="Lesen" onPress={onLesen} />
        <SmallBtn title="Üben" primary onPress={onUeben} />
      </View>
    </View>
  );
}
