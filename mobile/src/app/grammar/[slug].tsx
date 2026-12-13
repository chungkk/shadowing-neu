import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAdjacentLessons, getGrammarLesson, type GrammarLesson } from "@shared/grammar";
import { grammarExercises, grammarMistakes } from "@shared/grammar-exercises";
import { BlockView } from "@/components/grammar/GrammarBlocks";
import { CaseLegend, GrammarText } from "@/components/grammar/GrammarText";
import { Row, Section } from "@/components/SettingsList";
import { Text } from "@/components/Text";
import { Button, Cta, EmptyState, SectionTitle, styles } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { setGrammarDone } from "@/lib/grammar-store";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { useL } from "@/lib/quiz/strings";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { C, R } from "@/lib/theme";
import { useGrammar } from "@/lib/useGrammar";

/** Một bài ngữ pháp: một cột chữ để đọc, nút „Làm bài tập“ neo ở đáy */
export default function GrammarLessonScreen() {
  const L = useL();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const lesson = getGrammarLesson(slug);
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: lesson?.level ?? "" }} />
      {lesson ? (
        <LessonView key={slug} lesson={lesson} />
      ) : (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <EmptyState title={L("Không tìm thấy bài này", "Lektion nicht gefunden")} action={<Button title={L("Xem tất cả bài", "Alle Lektionen")} onPress={() => router.dismissTo("/grammar")} />} />
        </View>
      )}
    </View>
  );
}

function LessonView({ lesson }: { lesson: GrammarLesson }) {
  const L = useL();
  const insets = useSafeAreaInsets();
  const { width, tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  const column = Math.min(width - 2 * PAD, CONTENT_MAX);
  const { uid, done: doneSet } = useGrammar();
  const done = doneSet.has(lesson.slug);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => () => void stopSpeaking(), []);

  const onSpeak = (key: string, text: string, slow = false) => {
    haptic.tap();
    if (playingKey === key) {
      setPlayingKey(null);
      void stopSpeaking();
      return;
    }
    setPlayingKey(key);
    void speakGerman(text, { slow, onEnd: () => setPlayingKey((cur) => (cur === key ? null : cur)) });
  };

  const exercises = grammarExercises(lesson.slug).length;
  const mistakes = grammarMistakes(lesson.slug);
  const { prev, next } = getAdjacentLessons(lesson.slug);
  const usesCases = /\{(?:nom|akk|dat|gen):/.test(JSON.stringify(lesson.sections));
  const go = (slug: string) => router.replace(`/grammar/${slug}`);

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX + 2 * PAD, alignSelf: "center", paddingHorizontal: PAD, paddingTop: 12, paddingBottom: 32, gap: 36 }}
      >
        <View style={{ gap: 8 }}>
          <Text style={[styles.h1, { fontSize: 27, lineHeight: 34 }]} accessibilityRole="header">
            {lesson.title}
          </Text>
          {/* Tên bài đã có thuật ngữ tiếng Đức trong ngoặc thì khỏi ghi lại */}
          {!lesson.title.includes("(") && <Text style={{ color: C.text, fontSize: 15, fontWeight: "600" }}>{lesson.germanTitle}</Text>}
          <GrammarText text={lesson.summary} style={{ color: C.muted, fontSize: 15, lineHeight: 23 }} />
        </View>

        {lesson.sections.map((section, i) => (
          <View key={section.id} style={{ gap: 18 }}>
            <SectionTitle>{section.heading}</SectionTitle>
            {i === 0 && usesCases && <CaseLegend />}
            {section.blocks.map((block, b) => (
              <BlockView key={b} block={block} id={`${section.id}-${b}`} width={column} playingKey={playingKey} onSpeak={onSpeak} />
            ))}
          </View>
        ))}

        {lesson.keyPoints.length > 0 && (
          <View style={{ gap: 12, borderRadius: R.lg, backgroundColor: C.accentSoft, padding: 18 }}>
            <SectionTitle>{L("Cần nhớ", "Merke")}</SectionTitle>
            {lesson.keyPoints.map((point, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 12 }}>
                <SymbolView name="checkmark" size={14} tintColor={C.accentText} weight="bold" style={{ marginTop: 6 }} />
                <GrammarText text={point} style={{ flex: 1 }} />
              </View>
            ))}
          </View>
        )}

        {mistakes.length > 0 && (
          <View style={{ gap: 18 }}>
            <SectionTitle>{L("Lỗi người Việt hay mắc", "Typische Fehler")}</SectionTitle>
            {mistakes.map((m) => (
              <View key={m.wrong} style={{ gap: 4 }}>
                <Verdict ok={false} text={m.wrong} />
                <Verdict ok text={m.right} />
                <GrammarText text={m.why} style={{ marginLeft: 26, color: C.muted, fontSize: 15, lineHeight: 22 }} />
              </View>
            ))}
          </View>
        )}

        <View style={{ gap: 20 }}>
          <Button
            title={done ? L("Đã học xong", "Erledigt") : L("Đánh dấu đã học xong", "Als erledigt markieren")}
            variant={done ? "soft" : "plain"}
            icon={<SymbolView name={done ? "checkmark.circle.fill" : "circle"} size={17} tintColor={done ? C.accentText : C.text} />}
            onPress={() => setGrammarDone(uid, lesson.slug, !done)}
          />
          <Section>
            {next && <Row first icon="arrow.right" title={next.title} subtitle={L("Bài tiếp theo", "Nächste Lektion")} onPress={() => go(next.slug)} />}
            {prev && <Row first={!next} icon="arrow.left" title={prev.title} subtitle={L("Bài trước", "Vorige Lektion")} onPress={() => go(prev.slug)} />}
          </Section>
        </View>
      </ScrollView>

      {exercises > 0 && (
        <View style={{ borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.background, paddingHorizontal: PAD, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12) }}>
          <Cta
            title={L(`Làm bài tập · ${exercises} câu`, `Übungen · ${exercises} Aufgaben`)}
            onPress={() => {
              void stopSpeaking();
              router.push(`/grammar/quiz/${lesson.slug}`);
            }}
            style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
          />
        </View>
      )}
    </>
  );
}

function Verdict({ ok, text }: { ok: boolean; text: string }) {
  const L = useL();
  return (
    <View style={{ flexDirection: "row", gap: 12 }} accessible accessibilityLabel={`${ok ? L("Đúng", "Richtig") : L("Sai", "Falsch")}: ${text}`}>
      <SymbolView name={ok ? "checkmark" : "xmark"} size={14} tintColor={ok ? C.okText : C.redText} weight="bold" style={{ marginTop: 6 }} />
      <Text style={{ flex: 1, color: ok ? C.text : C.muted, fontSize: 16, lineHeight: 25, fontWeight: ok ? "600" : "400" }}>{text}</Text>
    </View>
  );
}
