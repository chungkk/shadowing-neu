import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { GRAMMAR_ROADMAP, nextInRoadmap } from "@content/grammar/roadmap";
import type { GrammarLevel } from "@content/grammar/types";
import { ALL_GRAMMAR_SUMMARIES, getGrammarCategory, type GrammarLessonSummary } from "@shared/grammar";
import { Text } from "@/components/Text";
import { Input, SectionTitle, Segmented, styles } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { useL } from "@/lib/quiz/strings";
import { BAND, C, R, STICKER } from "@/lib/theme";
import { useGrammar } from "@/lib/useGrammar";

const BY_SLUG = new Map(ALL_GRAMMAR_SUMMARIES.map((l) => [l.slug, l]));

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/ß/g, "ss");
const INDEX = ALL_GRAMMAR_SUMMARIES.map((l) => ({
  lesson: l,
  text: plain(`${l.title} ${l.germanTitle} ${l.summary} ${l.level} ${getGrammarCategory(l.categoryId)?.title ?? ""}`),
}));

const open = (slug: string) => {
  haptic.tap();
  router.push(`/grammar/${slug}`);
};

/** Ngữ pháp: lộ trình A1 → B2, bài nên học tiếp, ô tìm bài */
export default function GrammarScreen() {
  const L = useL();
  const { tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  const { done, best } = useGrammar();
  const [picked, setPicked] = useState<GrammarLevel | null>(null);
  const [query, setQuery] = useState("");

  const next = BY_SLUG.get(nextInRoadmap(done) ?? "");
  const step = GRAMMAR_ROADMAP.find((s) => s.level === (picked ?? next?.level)) ?? GRAMMAR_ROADMAP[0];
  const q = plain(query.trim());
  const found = useMemo(() => (q ? INDEX.filter((x) => x.text.includes(q)).map((x) => x.lesson) : null), [q]);
  const shown = found ?? step.slugs.flatMap((s) => BY_SLUG.get(s) ?? []);

  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX + 2 * PAD, alignSelf: "center", paddingHorizontal: PAD, paddingTop: tablet ? 20 : 12, paddingBottom: 60, gap: 16 }}
    >
      <Text style={styles.h1} accessibilityRole="header">
        {L("Ngữ pháp", "Grammatik")}
      </Text>

      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={L("Tìm bài, vd: Dativ", "Suchen, z. B. Dativ")}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
      />

      {!found && next && (
        <Pressable
          onPress={() => open(next.slug)}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderRadius: R.lg, backgroundColor: pressed ? BAND.deep : BAND.bg })}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 14, fontWeight: "600" }}>
              {done.size ? L("Học tiếp", "Weiterlernen") : L("Bắt đầu từ đây", "Hier anfangen")}
            </Text>
            <Text style={{ color: "#ffffff", fontSize: 18, lineHeight: 24, fontWeight: "700" }}>{next.title}</Text>
          </View>
          <SymbolView name="arrow.right" size={17} tintColor="#ffffff" weight="semibold" />
        </Pressable>
      )}

      {!found && <Segmented options={GRAMMAR_ROADMAP.map((s) => [s.level, s.level] as const)} value={step.level} onChange={setPicked} />}

      {found ? (
        <Text style={{ color: C.muted, fontSize: 14 }} accessibilityLiveRegion="polite">
          {found.length
            ? L(`${found.length} bài`, `${found.length} Lektionen`)
            : L("Không có bài nào khớp. Thử từ ngắn hơn, như „Perfekt“ hay „giới từ“.", "Nichts gefunden. Versuche ein kürzeres Wort, z. B. „Perfekt“.")}
        </Text>
      ) : (
        <SectionTitle
          right={
            <Text style={{ color: C.muted, fontSize: 14, fontVariant: ["tabular-nums"] }}>
              {step.slugs.filter((s) => done.has(s)).length}/{step.slugs.length}
            </Text>
          }
        >
          {step.title}
        </SectionTitle>
      )}

      {shown.length > 0 && (
        <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, overflow: "hidden" }}>
          {shown.map((l, i) => (
            <LessonRow key={l.slug} lesson={l} mark={found ? l.level : String(i + 1)} first={i === 0} done={done.has(l.slug)} next={l.slug === next?.slug} run={best[l.slug]} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function LessonRow({
  lesson,
  mark,
  first,
  done,
  next,
  run,
}: {
  lesson: GrammarLessonSummary;
  mark: string;
  first: boolean;
  done: boolean;
  next: boolean;
  run?: { correct: number; total: number };
}) {
  const L = useL();
  const score = run ? L(`Đúng ${run.correct}/${run.total}`, `${run.correct}/${run.total} richtig`) : "";
  return (
    <Pressable
      onPress={() => open(lesson.slug)}
      accessibilityRole="button"
      accessibilityLabel={[lesson.title, done && L("đã học xong", "erledigt"), score].filter(Boolean).join(", ")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 13,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: C.line,
        backgroundColor: pressed ? C.card2 : "transparent",
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: done ? C.buttonBg : next ? C.accentSoft : C.card2,
          borderWidth: next ? 1.5 : 0,
          borderColor: C.accent,
        }}
      >
        {done ? (
          <SymbolView name="checkmark" size={14} tintColor={C.onAccent} weight="bold" />
        ) : (
          <Text maxFontSizeMultiplier={1.2} style={{ color: next ? C.accentText : C.muted, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
            {mark}
          </Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 16, lineHeight: 22, fontWeight: "600" }}>{lesson.title}</Text>
        {!!score && <Text style={{ color: C.muted, fontSize: 13 }}>{score}</Text>}
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}
