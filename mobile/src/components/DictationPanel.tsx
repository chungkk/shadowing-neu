import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Animated, Easing, Keyboard, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Text, TextInput } from "./Text";
import { SymbolView } from "expo-symbols";
import {
  checkSlots,
  dictationTier,
  dictationWordCount,
  givenWordIndices,
  isOpenWord,
  nextOpenSlot,
  slotForTyped,
  slotsFromInput,
  splitDisplayPunct,
  splitWords,
  type DictationLevel,
  type WordState,
} from "@shared/dictation";
import { AnimatedMascot } from "./Mascot";
import { useReduceMotion } from "./Points";
import { C, R, STICKER, alpha, themed } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";
import { useOnceHint } from "@/lib/onceHint";
import { CoachLine, coachDone, useCoach } from "./CoachHint";

const BOX = themed((): Record<WordState | "hint", { border: string; bg: string; fg: string }> => ({
  correct: { border: alpha(C.ok, 0.55), bg: C.okSoft, fg: C.okText },
  close: { border: C.goldDark, bg: C.goldSoft, fg: C.amber },
  wrong: { border: C.red, bg: C.redSoft, fg: C.redText },
  missing: { border: alpha(C.red, 0.65), bg: C.redSoft, fg: C.redText },
  revealed: { border: alpha(C.gold, 0.6), bg: C.goldSoft, fg: C.amber },
  given: { border: "transparent", bg: "transparent", fg: C.text },
  hint: { border: C.border, bg: C.card2, fg: C.muted },
}));

/** Từ vừa gõ đúng: nhún nhẹ xuống ô */
function Stick({ on, reduce, children }: { on: boolean; reduce: boolean; children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduce) return;
    scale.setValue(1.14);
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 190, useNativeDriver: true }).start();
  }, [on, reduce, scale]);
  return <Animated.View style={{ flexDirection: "row", alignItems: "center", maxWidth: "100%", transform: [{ scale }] }}>{children}</Animated.View>;
}

const UMLAUTS = ["ä", "ö", "ü", "ß"];

/** Bản nháp 1 câu: chữ đã gõ + các từ đã bấm xem — giữ lại khi chuyển sang câu khác rồi quay về */
export type DictDraft = { input: string; revealed: number[] };

/**
 * Nghe chép chính tả 1 câu (bản di động phẳng, tối giản theo DESIGN.md):
 * - Từ hiện sẵn (`given`) là chữ thường thẳng hàng baseline, chỉ đóng khung những từ cần gõ.
 * - Gõ đúng tự nhảy sang ô kế tiếp; phím cách phát / dừng video.
 * - Nút "Xem từ" ở góc phải chân thẻ: giữ 380ms hoặc chạm 2 nhịp xác nhận để chống trượt tay mất chuỗi Combo.
 * - Khi xong câu (`result.done`): mọi từ đều phẳng kèm vạch chân báo chạm tra từ (`WordSheet`), bản dịch nằm gọn trong chân thẻ,
 *   và phản hồi theo mức điểm (`dictationTier`). Không có hàng nút sau khi xong — chuyển câu bằng thanh điều khiển dưới / phím Return.
 * - `speak`: khối luyện nói (Shadowing) của câu — chỉ hiện khi câu đã xong, nằm ngay dưới thẻ câu.
 * - `speech`: kết quả chấm nói của câu (từng từ theo khoảng trắng) → từ nói sai / bỏ sót được gạch đỏ ngay trên ô từ,
 *   để câu chỉ hiện một lần và lỗi viết lẫn lỗi nói của cùng một từ nằm cùng chỗ.
 * - Ô từ khi xong câu: chữ thường (chạm để tra từ), từ đã xem chữ vàng; đã nói thì đúng chữ xanh, sai nền đỏ nhạt.
 */
export function DictationPanel({
  text,
  level,
  onTogglePlay,
  onNext,
  onDone,
  draft,
  saved,
  onDraft,
  onHint,
  onEarn,
  onBreakStreak,
  onWord,
  translation,
  showTranslation = true,
  onToggleTranslation,
  compact = false,
  autoFocus,
  speak,
  speech,
  scale = 1,
  onActiveBox,
}: {
  text: string;
  level: DictationLevel;
  onTogglePlay: () => void;
  onNext: () => void;
  onDone: (correct: number, total: number) => void;
  onEarn?: (correct: number, total: number, input: string, revealed: number[]) => number;
  onBreakStreak?: () => void;
  draft?: DictDraft;
  saved?: { correct: number; total: number };
  onDraft: (d: DictDraft | null) => void;
  onHint?: (n: number) => void;
  onWord: (word: string) => void;
  translation?: string;
  showTranslation?: boolean;
  onToggleTranslation?: () => void;
  compact?: boolean;
  autoFocus?: boolean;
  speak?: ReactNode;
  speech?: { word: string; ok: boolean }[];
  /** Phóng to thẻ trên iPad (điện thoại = 1) */
  scale?: number;
  /** Vị trí (theo cửa sổ) của ô đang gõ mỗi khi đổi ô / mở bàn phím — để màn cha cuộn cho ô không bị che */
  onActiveBox?: (y: number, h: number) => void;
}) {
  const { t } = useI18n();
  const z = (n: number) => (scale === 1 ? n : Math.round(n * scale));
  const refWords = useMemo(() => splitWords(text), [text]);
  const targetTotal = useMemo(() => dictationWordCount(text, level), [text, level]);
  const savedForLevel = saved && saved.total >= targetTotal ? saved : undefined;
  // Có nháp → dựng lại đúng như lúc rời đi; chỉ có kết quả đã lưu → hiện đủ câu cho mức độ hiện tại
  const [slots, setSlots] = useState(() => {
    const given = givenWordIndices(text, level);
    if (draft) {
      const s = slotsFromInput(text, draft.input);
      return savedForLevel ? s.map((v, k) => v || (given.has(k) ? "" : refWords[k])) : s;
    }
    return savedForLevel ? refWords.map((w, k) => (given.has(k) ? "" : w)) : refWords.map(() => "");
  });
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set(draft?.revealed ?? []));
  const result = useMemo(() => checkSlots(text, slots, revealed, level), [text, slots, revealed, level]);
  const [checked, setChecked] = useState(() => !!savedForLevel || (!!draft && result.done));
  const [active, setActive] = useState(() => nextOpenSlot(result.words, result.words.length - 1));
  const activeSlot = !result.done && result.words[active] && !isOpenWord(result.words[active]) ? nextOpenSlot(result.words, active) : active;
  const [reported, setReported] = useState(!!savedForLevel);
  const [score, setScore] = useState(savedForLevel);
  const [stuck, setStuck] = useState(-1);

  const reduce = useReduceMotion();
  const [lift] = useState(() => new Animated.Value(0));
  const [turn] = useState(() => new Animated.Value(0));
  const hop = (h: number) => {
    if (reduce) return;
    lift.setValue(0);
    Animated.sequence([
      Animated.timing(lift, { toValue: -h, duration: 130, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(lift, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
    ]).start();
  };
  const nope = () => {
    if (reduce) return;
    turn.setValue(0);
    Animated.timing(turn, { toValue: 1, duration: 460, easing: Easing.linear, useNativeDriver: true }).start();
  };

  const revealedCount = result.words.filter((w) => w.state === "revealed").length;
  const [focused, setFocused] = useState(!!autoFocus);

  // Xác nhận 2 nhịp cho nút "Xem từ" (hoặc giữ 380ms mở ngay) để không mất chuỗi Combo do chạm nhầm
  const [armReveal, setArmReveal] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clearArm = () => {
    clearTimeout(armTimer.current);
    setArmReveal(false);
  };
  useEffect(() => () => clearTimeout(armTimer.current), []);

  const inputRef = useRef<TextInput>(null);
  const focusInput = () => inputRef.current?.focus();
  // Vừa nhảy ô: JS xoá ô nhập nhưng gõ nhanh bản gốc có thể chưa kịp xoá → cắt phần từ trước đi
  const justDone = useRef("");
  useEffect(() => {
    justDone.current = "";
  }, [activeSlot]);

  const activeRef = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!onActiveBox || !focused || result.done) return;
    const measure = () => activeRef.current?.measureInWindow((_x, y, _w, h) => h > 0 && onActiveBox(y, h));
    const timer = setTimeout(measure, 60);
    // Bàn phím vừa mở: đợi khung tự co xong rồi mới đo
    let late: ReturnType<typeof setTimeout> | undefined;
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      clearTimeout(late);
      late = setTimeout(measure, 120);
    });
    return () => {
      clearTimeout(timer);
      clearTimeout(late);
      sub.remove();
    };
  }, [activeSlot, focused, result.done, onActiveBox]);

  const moveTo = (k: number) => {
    if (k !== activeSlot && slots[activeSlot] && isOpenWord(result.words[activeSlot])) onBreakStreak?.();
    justDone.current = "";
    clearArm();
    setActive(k);
  };

  const finish = (r = result, baseSlots = slots) => {
    if (!reported) {
      setReported(true);
      setChecked(true);
      setScore({ correct: r.correct, total: r.total });
      setSlots(baseSlots);
      clearArm();
      if (r.total > 0) {
        haptic.success();
        if (dictationTier(r.correct, r.total) !== "low") hop(14);
      }
      onDone(r.correct, r.total);
    }
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    if (result.done && !reported) finishRef.current();
  }, [result.done, reported]);

  const change = (nextSlots: string[], nextRevealed: Set<number>) => {
    const nextInput = nextSlots.join(" ");
    setSlots(nextSlots);
    setRevealed(nextRevealed);
    onDraft({ input: nextInput, revealed: [...nextRevealed] });
    const r = checkSlots(text, nextSlots, nextRevealed, level);
    if (onEarn) onEarn(r.correct, r.total, nextInput, r.words.flatMap((w, k) => (w.state === "revealed" ? [k] : [])));
    setChecked(r.done);
    if (r.done) finish(r, nextSlots);
    return r;
  };

  /** Gõ vào ô đang chọn; từ gõ đúng → nhảy sang ô chưa xong kế tiếp */
  const type = (raw: string) => {
    if (result.done || !refWords.length) return;
    clearArm();
    let fresh = raw;
    if (justDone.current && raw.length > justDone.current.length && raw.startsWith(justDone.current)) {
      fresh = raw.slice(justDone.current.length);
    }
    justDone.current = "";
    if (fresh === `${slots[activeSlot]} `) return onTogglePlay();
    const value = fresh.replace(/\s/g, "").replace(/^[^\p{L}\p{N}]+/u, "");
    if (value) coachDone("type");
    const at = slotForTyped(result.words, activeSlot, value);
    const next = [...slots];
    if (at !== activeSlot) {
      if (slots[activeSlot] && isOpenWord(result.words[activeSlot])) onBreakStreak?.();
      next[activeSlot] = "";
    }
    next[at] = value;
    const r = change(next, revealed);
    if (r.words[at].state === "correct") {
      setStuck(at);
      if (!r.done) {
        haptic.select();
        hop(7);
      }
      setActive(nextOpenSlot(r.words, at));
      justDone.current = raw;
    } else setActive(at);
  };

  /** Mở xem các từ ks (bỏ qua từ đã gõ đúng / đã xem) → hiện từ, từ đó không được Exp */
  const reveal = (ks: number[]) => {
    clearArm();
    const fresh = ks.filter((k) => isOpenWord(result.words[k]));
    if (!fresh.length) return;
    onBreakStreak?.();
    const r = change(slots, new Set([...revealed, ...fresh]));
    if (!isOpenWord(r.words[activeSlot])) setActive(nextOpenSlot(r.words, activeSlot));
    onHint?.(fresh.length);
  };

  const check = () => {
    clearArm();
    setChecked(true);
    if (result.done) return;
    onBreakStreak?.();
    haptic.error();
    nope();
    setActive(nextOpenSlot(result.words, result.words.length - 1));
  };
  const submit = () => (result.done ? onNext() : check());

  const left = result.words.filter(isOpenWord).length;
  const solved = result.total - left;
  const shownScore = score ?? { correct: result.correct, total: result.total };
  const tier = dictationTier(shownScore.correct, shownScore.total);
  const lowScore = result.done && shownScore.total > 0 && tier === "low";
  const praise = t("review.praise").split("|");
  const nums = { c: shownScore.correct, n: shownScore.total };
  const revTail = revealedCount ? t("dict.revealed", { k: revealedCount }) : "";
  const say = result.done
    ? shownScore.total === 0
      ? t("dict.sayNamesOnly")
      : shownScore.correct === shownScore.total
        ? t("dict.sayPerfect", { ...nums, praise: praise[text.length % praise.length] })
        : tier === "good"
          ? t("dict.sayGood", { ...nums, r: revTail })
          : tier === "ok"
            ? t("dict.sayOk", { ...nums, r: revTail })
            : t("dict.sayLow", { ...nums, r: revTail })
    : checked
      ? t("dict.sayPartial", { c: result.correct, n: result.total })
      : solved
        ? t("dict.sayLeft", { n: left })
        : t("dict.sayIdle");

  // Căn kết quả nói (tách theo khoảng trắng, còn dấu câu đứng riêng) với các ô từ (tách thêm ở gạch nối): gộp ô tới khi đủ từ
  const speechBad = useMemo(() => {
    if (!speech) return null;
    const nrm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const said = speech.filter((w) => nrm(w.word));
    const bad = new Set<number>();
    let j = 0;
    let acc = "";
    result.words.forEach((w, k) => {
      const cur = said[j];
      if (!cur) return;
      if (!cur.ok) bad.add(k);
      acc += nrm(w.text);
      if (acc.length >= nrm(cur.word).length) {
        j++;
        acc = "";
      }
    });
    return bad;
  }, [speech, result.words]);
  const [tapHint, tapHintDone] = useOnceHint("dict-tap-word");
  const coachTap = useCoach("tap");

  const activeOpen = !result.done && !!result.words[activeSlot] && isOpenWord(result.words[activeSlot]);
  const showHeader = !compact || result.done || checked;

  const wordsContent = result.words.map((w, k) => {
    const { lead, core, trail } = splitDisplayPunct(w.text);

    if (result.done) {
      const isRevealed = w.state === "revealed";
      // Đã nói: tô thẳng lên chữ — đúng chữ xanh, sai nền đỏ nhạt chữ đỏ · chưa nói: chữ thường (từ đã xem chữ vàng)
      const saidWrong = !!speechBad?.has(k);
      const fg = speechBad ? (saidWrong ? C.redText : C.okText) : isRevealed ? C.amber : C.text;
      return (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", minHeight: z(34) }}>
          {!!lead && <Text style={{ color: C.muted, fontSize: z(16), lineHeight: z(21) }}>{lead}</Text>}
          <Pressable
            onPress={() => {
              tapHintDone();
              onWord(w.text);
            }}
            hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
            accessibilityRole="button"
            accessibilityLabel={saidWrong ? `${w.text}, ${t("dict.a11ySaidWrong")}` : w.text}
            style={({ pressed }) => ({
              minHeight: z(32),
              paddingHorizontal: saidWrong ? z(6) : 2,
              paddingVertical: 3,
              borderRadius: 7,
              justifyContent: "center",
              backgroundColor: pressed ? C.card2 : saidWrong ? C.redSoft : "transparent",
            })}
          >
            <Text style={{ color: fg, fontSize: z(16), lineHeight: z(21), fontWeight: saidWrong || isRevealed ? "700" : "600" }}>{core}</Text>
          </Pressable>
          {!!trail && <Text style={{ color: C.muted, fontSize: z(16), lineHeight: z(21) }}>{trail}</Text>}
        </View>
      );
    }

    if (w.state === "given") {
      return (
        <View key={k} style={{ minHeight: z(36), borderWidth: 1, borderColor: "transparent", paddingHorizontal: 2, justifyContent: "center" }}>
          <Text style={{ color: C.text, fontSize: z(16), lineHeight: z(20), fontWeight: "600" }}>{w.text}</Text>
        </View>
      );
    }

    const shown = w.state === "correct" || w.state === "revealed";
    const b = BOX[shown || checked ? w.state : "hint"];
    const isActive = k === activeSlot && focused;
    const typed = slots[k];
    const label = shown ? core : typed;
    const fg = typed && !shown && !checked ? C.text : b.fg;

    return (
      <Stick key={k} on={k === stuck} reduce={reduce}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: z(36) }}>
          {!!lead && <Text style={{ color: C.muted, fontSize: z(16), lineHeight: z(20), marginRight: 1 }}>{lead}</Text>}
          <Pressable
            ref={k === activeSlot ? activeRef : undefined}
            disabled={w.state === "revealed"}
            onPress={() => {
              moveTo(k);
              focusInput();
            }}
            accessibilityLabel={shown ? w.text : typed || t("dict.hiddenWord")}
            style={{
              flexDirection: "row",
              borderColor: isActive ? C.accent : typed && !shown && !checked ? alpha(C.text, 0.45) : b.border,
              backgroundColor: isActive ? C.card : b.bg,
              borderWidth: isActive ? 1.5 : 1,
              borderRadius: R.sm,
              paddingHorizontal: z(9),
              minHeight: z(36),
              minWidth: z(46),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {!!label && (
              <Text
                style={{
                  flexShrink: 1,
                  color: fg,
                  fontWeight: "700",
                  fontSize: z(16),
                  lineHeight: z(20),
                }}
              >
                {label}
              </Text>
            )}
            {isActive && <View style={{ width: 2, height: z(17), marginLeft: 1, borderRadius: 1, backgroundColor: C.accent }} />}
          </Pressable>
          {!!trail && <Text style={{ color: C.muted, fontSize: z(16), lineHeight: z(20), marginLeft: 1 }}>{trail}</Text>}
        </View>
      </Stick>
    );
  });

  return (
    <View style={{ gap: compact ? 10 : 12 }}>
      <View style={{ ...STICKER, backgroundColor: C.card, borderRadius: R.lg, padding: z(compact ? 12 : 14), gap: z(compact ? 10 : 12) }}>
        {showHeader && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {!compact && (
              <Animated.View
                style={{
                  transform: [
                    { translateY: lift },
                    { rotate: turn.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", "-9deg", "8deg", "-4deg", "0deg"] }) },
                  ],
                }}
              >
                <View style={{ width: z(36), height: z(36), transform: [{ scaleX: -1 }] }}>
                  {reduce ? <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: z(36), height: z(36) }} /> : <AnimatedMascot size={z(36)} />}
                </View>
              </Animated.View>
            )}
            <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: lowScore || (checked && !result.done) ? C.amber : C.text, fontWeight: "700", fontSize: z(14), lineHeight: z(20) }}>
              {say}
            </Text>
          </View>
        )}

        {result.done ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: z(6), rowGap: z(8) }}>{wordsContent}</View>
        ) : (
          <Pressable onPress={focusInput} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: z(6), rowGap: z(8) }}>
            <TextInput
              ref={inputRef}
              accessibilityLabel={t("dict.typeWhat")}
              value={slots[activeSlot] ?? ""}
              onChangeText={type}
              onSubmitEditing={submit}
              onKeyPress={({ nativeEvent: { key } }) => {
                if (key !== "Backspace" || slots[activeSlot] || result.done) return;
                for (let k = activeSlot - 1; k >= 0; k--) {
                  const w = result.words[k];
                  if (w && isOpenWord(w)) return moveTo(k);
                }
              }}
              autoFocus={autoFocus}
              onFocus={() => setFocused(true)}
              onBlur={() => {
                setFocused(false);
                clearArm();
              }}
              submitBehavior="submit"
              returnKeyType={result.done ? "next" : "done"}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              caretHidden
              style={{ position: "absolute", top: 0, left: 0, width: 1, height: 1, opacity: 0 }}
            />
            {wordsContent}
          </Pressable>
        )}

        {/* Chân thẻ: khi đang gõ là phím Đức ä/ö/ü/ß + nút Xem từ; khi xong câu là Bản dịch + nút tắt/mở dịch nhanh */}
        <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, gap: 8 }}>
          {result.done ? (
            <>
              {coachTap && <CoachLine icon="hand.tap.fill" text={t("coach.tap")} />}
              {showTranslation && !!translation && <Text style={{ color: C.muted, fontSize: z(14.5), lineHeight: z(21) }}>{translation}</Text>}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ flex: 1, color: C.muted, fontSize: z(12) }} numberOfLines={1}>
                  {tapHint && !coachTap ? t("dict.tapWord") : ""}
                </Text>
                {!!onToggleTranslation && (
                  <Pressable
                    onPress={() => {
                      haptic.select();
                      onToggleTranslation();
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingVertical: 2,
                      opacity: pressed ? 0.65 : 1,
                    })}
                  >
                    <SymbolView name="translate" size={z(13)} tintColor={showTranslation ? C.muted : C.accentText} />
                    <Text style={{ color: showTranslation ? C.muted : C.accentText, fontSize: z(12), fontWeight: "700" }}>
                      {showTranslation ? t("dict.toggleTrHide") : t("dict.toggleTrShow")}
                    </Text>
                  </Pressable>
                )}
              </View>
            </>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              {focused ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {UMLAUTS.map((ch) => (
                    <Pressable
                      key={ch}
                      onPress={() => {
                        justDone.current = "";
                        type((slots[activeSlot] ?? "") + ch);
                      }}
                      hitSlop={3}
                      accessibilityRole="button"
                      accessibilityLabel={ch}
                      style={({ pressed }) => ({
                        width: z(40),
                        height: z(36),
                        borderRadius: R.sm,
                        borderWidth: 1,
                        borderColor: C.line,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: pressed ? C.border : C.card2,
                      })}
                    >
                      <Text maxFontSizeMultiplier={1.2} style={{ color: C.text, fontSize: z(17), fontWeight: "700" }}>
                        {ch}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Text style={{ flex: 1, color: checked ? C.amber : C.muted, fontSize: z(12), lineHeight: z(17) }} numberOfLines={2}>
                  {checked ? t("dict.fixHint") : t("dict.idleFooter")}
                </Text>
              )}

              {activeOpen && (
                <Pressable
                  onLongPress={() => {
                    haptic.firm();
                    reveal([activeSlot]);
                  }}
                  delayLongPress={380}
                  onPress={() => {
                    if (armReveal) {
                      haptic.firm();
                      reveal([activeSlot]);
                      return;
                    }
                    haptic.tap();
                    setArmReveal(true);
                    clearTimeout(armTimer.current);
                    armTimer.current = setTimeout(() => setArmReveal(false), 1800);
                  }}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={t("dict.revealWord")}
                  accessibilityHint={t("dict.holdToReveal")}
                  accessibilityActions={[{ name: "activate" }]}
                  onAccessibilityAction={() => reveal([activeSlot])}
                  style={({ pressed }) => ({
                    height: z(36),
                    paddingHorizontal: z(10),
                    borderRadius: z(18),
                    borderWidth: 1,
                    borderColor: armReveal ? C.gold : C.border,
                    backgroundColor: armReveal ? C.goldSoft : pressed ? C.border : C.card2,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                  })}
                >
                  <SymbolView name={armReveal ? "eye.fill" : "eye"} size={z(13)} tintColor={armReveal ? C.amber : C.muted} weight="semibold" />
                  <Text maxFontSizeMultiplier={1.2} style={{ color: armReveal ? C.amber : C.text, fontSize: z(12.5), fontWeight: armReveal ? "800" : "700" }}>
                    {armReveal ? t("dict.revealArm") : t("dict.revealShort")}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>

      {result.done && speak}

      {/* Đang gõ: chỉ một liên kết nhỏ "Hiện cả câu" — không có nút Kiểm tra (gõ đúng tự sang ô, Return trên bàn phím để kiểm tra) */}
      {!result.done && (
        <Pressable
          onPress={() => {
            haptic.tap();
            reveal(result.words.map((_, k) => k));
          }}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => ({
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: z(14),
            paddingVertical: compact ? 6 : 10,
            borderRadius: z(18),
            backgroundColor: pressed ? C.card2 : "transparent",
          })}
        >
          <SymbolView name="eye" size={z(14)} tintColor={C.muted} weight="semibold" />
          <Text maxFontSizeMultiplier={1.3} style={{ color: C.muted, fontSize: z(14), fontWeight: "600" }}>
            {t("dict.showAllShort")}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
