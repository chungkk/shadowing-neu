import { useRef, useState, type ComponentRef } from "react";
import { Keyboard, Pressable, ScrollView, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nextInRoadmap } from "@content/grammar/roadmap";
import type { GrammarExercise } from "@content/grammar/types";
import { getGrammarLesson } from "@shared/grammar";
import { grammarExercises } from "@shared/grammar-exercises";
import { GRAMMAR_PASS_PERCENT, gradeExercise, isGrammarPass, rightAnswer, type GrammarAnswer } from "@shared/grammar-grade";
import { KeyboardAvoid } from "@/components/KeyboardAvoid";
import { GrammarText } from "@/components/grammar/GrammarText";
import { DISPLAY, Text, TextInput } from "@/components/Text";
import { Button, Cta, EmptyState, styles } from "@/components/ui";
import { submitGrammarQuiz, type GrammarSave } from "@/lib/grammar-store";
import { haptic } from "@/lib/haptics";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { useL } from "@/lib/quiz/strings";
import { C, R, STICKER, alpha } from "@/lib/theme";
import { useGrammar } from "@/lib/useGrammar";

const UMLAUTS = ["ä", "ö", "ü", "ß"];

/** Xáo các mảnh câu, không bao giờ trùng thứ tự đúng */
function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.every((x, i) => x === i) ? order.reverse() : order;
}

/** Bài tập của một bài ngữ pháp: mỗi lần một câu, chấm ngay; hết câu thì tự nộp và liệt kê câu sai */
export default function GrammarQuizScreen() {
  const L = useL();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const exercises = grammarExercises(slug);
  const [round, setRound] = useState(0);
  if (!exercises.length) {
    return (
      <View style={[styles.screen, { justifyContent: "center" }]}>
        <EmptyState title={L("Bài này chưa có bài tập", "Noch keine Übungen")} action={<Button title={L("Quay lại", "Zurück")} onPress={() => router.back()} />} />
      </View>
    );
  }
  return <Quiz key={`${slug}-${round}`} slug={slug} exercises={exercises} onRestart={() => setRound(round + 1)} />;
}

function Quiz({ slug, exercises, onRestart }: { slug: string; exercises: GrammarExercise[]; onRestart: () => void }) {
  const L = useL();
  const { tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const frame = useRef(0); // chiều cao khung cuộn
  const { uid, done } = useGrammar();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [answers, setAnswers] = useState<GrammarAnswer[]>([]);
  const [current, setCurrent] = useState(0); // = total → màn kết quả
  const [draft, setDraft] = useState(""); // câu điền từ / xếp câu đang làm dở
  const [typing, setTyping] = useState(false);
  const [save, setSave] = useState<GrammarSave | null>(null);

  const total = exercises.length;
  const ex = exercises[current];
  const answered = current < answers.length;
  const correct = answers.filter((a, i) => gradeExercise(exercises[i], a)).length;
  const passed = isGrammarPass(correct, total);
  const nextSlug = nextInRoadmap(done, slug);

  const answer = (a: GrammarAnswer) => {
    if (answered) return;
    Keyboard.dismiss();
    const all = [...answers, a];
    setAnswers(all);
    setDraft("");
    setTyping(false); // ô nhập bị gỡ ngay nên không có onBlur
    if (gradeExercise(ex, a)) haptic.success();
    else haptic.error();
    if (all.length === total) {
      const right = all.filter((x, i) => gradeExercise(exercises[i], x)).length;
      void submitGrammarQuiz(uid, slug, all, right, isGrammarPass(right, total)).then(setSave);
    }
  };
  const goNext = () => {
    setCurrent(current + 1);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: ex ? L(`Câu ${current + 1}/${total}`, `Aufgabe ${current + 1}/${total}`) : L("Kết quả", "Ergebnis") }} />
      <KeyboardAvoid style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets={false}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => {
            frame.current = e.nativeEvent.layout.height;
          }}
          // Lời giải nằm khuất dưới đáy thì cuộn tới; còn vừa màn thì để yên
          onContentSizeChange={(_, h) => answered && ex && h + headerHeight > frame.current && scroll.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX + 2 * PAD, alignSelf: "center", paddingHorizontal: PAD, paddingTop: 12, paddingBottom: 24, gap: 20 }}
        >
          {ex ? (
            <>
              <View
                style={{ height: 6, borderRadius: 3, backgroundColor: C.card2, overflow: "hidden" }}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: total, now: answers.length }}
              >
                <View style={{ height: 6, borderRadius: 3, width: `${(answers.length / total) * 100}%`, backgroundColor: C.accent }} />
              </View>
              <View style={{ gap: 4 }}>
                <Text style={{ color: C.muted, fontSize: 14 }}>
                  {ex.type === "choice" ? L("Chọn đáp án", "Wähle die Antwort") : ex.type === "fill" ? L("Điền từ", "Ergänze das Wort") : L("Sắp xếp câu", "Ordne den Satz")}
                </Text>
                <GrammarText text={ex.question} style={{ fontSize: 20, lineHeight: 29, fontWeight: "700" }} />
              </View>

              {ex.type === "choice" ? (
                <Choice ex={ex} answer={answered ? answers[current] : undefined} onAnswer={answer} />
              ) : answered ? null : ex.type === "fill" ? (
                <Fill key={current} text={draft} onText={setDraft} onSubmit={() => draft.trim() && answer(draft.trim())} onFocusChange={setTyping} />
              ) : (
                <Order key={current} ex={ex} onChange={setDraft} />
              )}

              {answered ? (
                <Feedback ex={ex} answer={answers[current]} />
              ) : (
                ex.type !== "choice" && (
                  <Pressable onPress={() => answer("")} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "flex-start", minHeight: 36, justifyContent: "center" }}>
                    <Text style={{ color: C.muted, fontSize: 15, fontWeight: "600" }}>{L("Xem đáp án", "Lösung zeigen")}</Text>
                  </Pressable>
                )
              )}
            </>
          ) : (
            <Result slug={slug} exercises={exercises} answers={answers} correct={correct} passed={passed} save={save} />
          )}
        </ScrollView>

        {(!ex || answered || ex.type !== "choice") && (
          <View style={{ paddingHorizontal: PAD, paddingTop: 10, paddingBottom: typing ? 10 : Math.max(insets.bottom, 12), backgroundColor: C.background }}>
            <View style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", gap: 10 }}>
              {!ex ? (
                <>
                  {passed && nextSlug && <Cta title={L("Học bài tiếp theo", "Nächste Lektion")} icon="arrow.right" onPress={() => router.dismissTo(`/grammar/${nextSlug}`)} />}
                  {passed ? (
                    <Button title={L("Làm lại", "Noch einmal")} onPress={onRestart} />
                  ) : (
                    <>
                      <Cta title={L("Làm lại", "Noch einmal")} icon="arrow.counterclockwise" onPress={onRestart} />
                      <Button title={L("Đọc lại bài", "Lektion noch einmal lesen")} onPress={() => router.back()} />
                    </>
                  )}
                </>
              ) : answered ? (
                <Cta title={current + 1 === total ? L("Xem kết quả", "Ergebnis ansehen") : L("Câu tiếp theo", "Weiter")} onPress={goNext} />
              ) : (
                <Button title={L("Kiểm tra", "Prüfen")} variant="primary" disabled={!draft.trim()} onPress={() => answer(draft.trim())} style={{ minHeight: 56, borderRadius: R.lg }} />
              )}
            </View>
          </View>
        )}
      </KeyboardAvoid>
    </View>
  );
}

function Choice({ ex, answer, onAnswer }: { ex: Extract<GrammarExercise, { type: "choice" }>; answer: GrammarAnswer | undefined; onAnswer: (a: number) => void }) {
  const answered = answer !== undefined;
  return (
    <View style={{ gap: 10 }}>
      {ex.options.map((opt, i) => {
        const right = answered && i === ex.answer;
        const wrong = answered && !right && i === answer;
        return (
          <Pressable
            key={i}
            disabled={answered}
            onPress={() => onAnswer(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: answer === i, disabled: answered }}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 56,
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderRadius: R.md,
              borderWidth: 1,
              borderColor: right ? alpha(C.ok, 0.5) : wrong ? alpha(C.red, 0.5) : C.border,
              backgroundColor: right ? C.okSoft : wrong ? C.redSoft : pressed ? C.card2 : C.card,
            })}
          >
            <GrammarText text={opt} style={{ flex: 1, lineHeight: 23, color: right ? C.okText : wrong ? C.redText : answered ? C.muted : C.text, fontWeight: right ? "700" : "500" }} />
            {(right || wrong) && <SymbolView name={right ? "checkmark.circle.fill" : "xmark.circle.fill"} size={18} tintColor={right ? C.okText : C.redText} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function Fill({ text, onText, onSubmit, onFocusChange }: { text: string; onText: (t: string) => void; onSubmit: () => void; onFocusChange: (on: boolean) => void }) {
  const L = useL();
  const sel = useRef<{ start: number; end: number } | null>(null);
  const insert = (ch: string) => {
    haptic.select();
    const { start, end } = sel.current ?? { start: text.length, end: text.length };
    onText(text.slice(0, start) + ch + text.slice(end));
    sel.current = { start: start + 1, end: start + 1 };
  };
  return (
    <View style={{ gap: 10 }}>
      <TextInput
        value={text}
        onChangeText={onText}
        onSelectionChange={(e) => {
          sel.current = e.nativeEvent.selection;
        }}
        onSubmitEditing={onSubmit}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        submitBehavior="submit"
        returnKeyType="done"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        maxLength={60}
        placeholder={L("Gõ từ còn thiếu", "Fehlendes Wort")}
        placeholderTextColor={C.muted}
        accessibilityLabel={L("Từ còn thiếu", "Fehlendes Wort")}
        style={[styles.input, { fontSize: 18, minHeight: 54 }]}
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {UMLAUTS.map((ch) => (
          <Pressable
            key={ch}
            onPress={() => insert(ch)}
            accessibilityRole="button"
            accessibilityLabel={ch}
            style={({ pressed }) => ({ width: 48, height: 44, borderRadius: R.sm, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? C.accentSoft : C.card2 })}
          >
            <Text style={{ color: C.text, fontSize: 18, fontWeight: "600" }}>{ch}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Order({ ex, onChange }: { ex: Extract<GrammarExercise, { type: "order" }>; onChange: (sentence: string) => void }) {
  const L = useL();
  const [order] = useState(() => shuffled(ex.words.length));
  const [picked, setPicked] = useState<number[]>([]);
  const full = picked.length === ex.words.length;
  const pick = (next: number[]) => {
    haptic.select();
    setPicked(next);
    onChange(next.length === ex.words.length ? next.map((n) => ex.words[n]).join(" ") : ""); // xếp đủ mới cho kiểm tra
  };
  const chip = { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: R.sm, borderWidth: 1 } as const;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, minHeight: 64, padding: 10, borderRadius: R.md, backgroundColor: C.card2 }}>
        {!picked.length && <Text style={{ color: C.muted, fontSize: 14, paddingHorizontal: 6 }}>{L("Chạm các mảnh bên dưới theo đúng thứ tự", "Tippe die Teile in der richtigen Reihenfolge an")}</Text>}
        {picked.map((n) => (
          <Pressable
            key={n}
            onPress={() => pick(picked.filter((x) => x !== n))}
            accessibilityRole="button"
            accessibilityLabel={L(`Bỏ „${ex.words[n]}“ ra`, `„${ex.words[n]}“ entfernen`)}
            style={{ ...chip, borderColor: alpha(C.accent, 0.45), backgroundColor: C.accentSoft }}
          >
            <Text style={{ color: C.accentText, fontSize: 16, fontWeight: "600" }}>{ex.words[n]}</Text>
          </Pressable>
        ))}
        {full && <Text style={{ color: C.text, fontSize: 18, fontWeight: "700" }}>{ex.end}</Text>}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {order.map((n) => {
          const used = picked.includes(n);
          return (
            <Pressable
              key={n}
              disabled={used}
              onPress={() => pick([...picked, n])}
              accessibilityRole="button"
              accessibilityState={{ disabled: used }}
              style={({ pressed }) => ({ ...chip, borderColor: C.border, backgroundColor: pressed ? C.card2 : C.card, opacity: used ? 0.3 : 1 })}
            >
              <Text style={{ color: C.text, fontSize: 16, fontWeight: "600" }}>{ex.words[n]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Lời chấm + đáp án + giải thích */
function Feedback({ ex, answer }: { ex: GrammarExercise; answer: GrammarAnswer }) {
  const L = useL();
  const ok = gradeExercise(ex, answer);
  return (
    <View style={{ gap: 5, borderRadius: R.lg, padding: 16, backgroundColor: ok ? C.okSoft : C.goldSoft }} accessibilityLiveRegion="polite">
      <Text style={{ color: ok ? C.okText : C.amber, fontSize: 16, fontWeight: "700" }}>{ok ? L("Chính xác!", "Richtig!") : L("Chưa đúng", "Noch nicht richtig")}</Text>
      {ex.type !== "choice" && (
        <Text style={{ color: C.text, fontSize: 16, lineHeight: 24 }}>
          {L("Đáp án", "Lösung")}: <Text style={{ fontWeight: "700" }}>{ok && ex.type === "order" ? `${answer}${ex.end}` : rightAnswer(ex)}</Text>
          {!ok && !!answer && (
            <Text style={{ color: C.muted }}>
              {" "}
              ({L("bạn trả lời", "deine Antwort")}: {answer})
            </Text>
          )}
        </Text>
      )}
      <GrammarText text={ex.explanation} style={{ fontSize: 15, lineHeight: 23 }} />
    </View>
  );
}

function Result({
  slug,
  exercises,
  answers,
  correct,
  passed,
  save,
}: {
  slug: string;
  exercises: GrammarExercise[];
  answers: GrammarAnswer[];
  correct: number;
  passed: boolean;
  save: GrammarSave | null;
}) {
  const L = useL();
  const total = exercises.length;
  const need = Math.ceil((total * GRAMMAR_PASS_PERCENT) / 100);
  const wrong = exercises.flatMap((ex, i) => (gradeExercise(ex, answers[i]) ? [] : [{ ex, i, a: answers[i] }]));
  const gain = save?.state === "saved" ? save.gain : 0;
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ color: C.muted, fontSize: 15 }}>{getGrammarLesson(slug)?.title}</Text>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 27, lineHeight: 34, fontWeight: "800", letterSpacing: -0.6 }} accessibilityRole="header">
          {passed ? L(`Đạt rồi! Đúng ${correct}/${total} câu`, `Bestanden! ${correct}/${total} richtig`) : L(`Đúng ${correct}/${total} câu, cần ${need} để đạt`, `${correct}/${total} richtig, nötig sind ${need}`)}
        </Text>
        <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22 }} accessibilityLiveRegion="polite">
          {!save
            ? L("Đang lưu kết quả…", "Ergebnis wird gespeichert …")
            : save.state === "queued"
              ? L("Đã giữ kết quả trên máy, có mạng sẽ tự gửi.", "Auf dem Gerät gespeichert, wird bei Verbindung gesendet.")
              : !passed
                ? L("Xem lại các câu sai rồi thử thêm lượt nữa.", "Sieh dir die Fehler an und versuche es noch einmal.")
                : save.state === "guest"
                  ? L("Đã lưu trên máy này. Đăng nhập để giữ tiến độ và nhận Exp.", "Auf diesem Gerät gespeichert. Melde dich an, um den Fortschritt zu behalten und Exp zu sammeln.")
                  : L("Bài này đã được tính là học xong.", "Diese Lektion ist erledigt.")}
          {gain > 0 && <Text style={{ color: C.gem, fontWeight: "700" }}> +{gain} Exp</Text>}
        </Text>
      </View>

      {wrong.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: "700" }} accessibilityRole="header">
            {L("Câu cần xem lại", "Noch einmal ansehen")}
          </Text>
          <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, overflow: "hidden" }}>
            {wrong.map(({ ex, i, a }, k) => {
              const mine = ex.type === "choice" ? ex.options[Number(a)] : a;
              return (
                <View key={i} style={{ gap: 4, padding: 16, borderTopWidth: k ? 1 : 0, borderTopColor: C.line }}>
                  <GrammarText text={ex.question} style={{ lineHeight: 23, fontWeight: "600" }} />
                  <GrammarText text={rightAnswer(ex)} style={{ color: C.okText, lineHeight: 23, fontWeight: "700" }} />
                  {!!mine && <GrammarText text={`${L("Bạn trả lời", "Deine Antwort")}: ${mine}`} style={{ color: C.muted, fontSize: 15, lineHeight: 22 }} />}
                  <GrammarText text={ex.explanation} style={{ color: C.muted, fontSize: 15, lineHeight: 22 }} />
                </View>
              );
            })}
          </View>
        </View>
      )}
    </>
  );
}
