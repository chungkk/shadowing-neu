import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, View, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { Text, TextInput } from "./Text";
import { SymbolView } from "expo-symbols";
import {
  checkSlots,
  comboMilestone,
  comboPoints,
  dictationTier,
  dictationWordCount,
  givenWordIndices,
  hintFor,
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
import { Button } from "./ui";
import { C, R, STICKER, alpha, themed } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";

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
 *   và phản hồi theo mức điểm (`dictationTier`: dưới 50% khuyên làm lại + đảo nút "Làm lại" lên chính).
 */
export function DictationPanel({
  text,
  level,
  onTogglePlay,
  onNext,
  onRetry,
  onDone,
  hasNext,
  draft,
  saved,
  onDraft,
  onHint,
  onEarn,
  streak = 0,
  onBreakStreak,
  onWord,
  translation,
  showTranslation = true,
  onToggleTranslation,
  compact = false,
  autoFocus,
}: {
  text: string;
  level: DictationLevel;
  onTogglePlay: () => void;
  onNext: () => void;
  onRetry?: () => void;
  onDone: (correct: number, total: number) => void;
  onEarn?: (correct: number, total: number, input: string, revealed: number[]) => number;
  streak?: number;
  onBreakStreak?: () => void;
  hasNext: boolean;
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
}) {
  const { t } = useI18n();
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
  const [gained, setGained] = useState(0);
  const [stuck, setStuck] = useState(-1);

  // Chuỗi vừa vượt mốc 5 / 10 / 20 → khung "Combo n!" nổi lên trong chốc lát + rung
  const [milestone, setMilestone] = useState(0);
  const [pop] = useState(() => new Animated.Value(0));
  const prevStreak = useRef(streak);
  const reduce = useReduceMotion();
  useEffect(() => {
    const m = comboMilestone(prevStreak.current, streak);
    prevStreak.current = streak;
    if (!m) return;
    haptic.success();
    setMilestone(m);
    pop.setValue(0);
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      Animated.delay(1100),
      Animated.timing(pop, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(({ finished }) => finished && setMilestone(0));
  }, [streak, pop]);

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
    const gain = onEarn?.(r.correct, r.total, nextInput, r.words.flatMap((w, k) => (w.state === "revealed" ? [k] : []))) ?? 0;
    if (gain > 0) setGained((g) => g + gain);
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

  /** Làm lại câu này từ đầu (kết quả mới sẽ ghi đè khi làm xong) */
  const retry = () => {
    const empty = refWords.map(() => "");
    setSlots(empty);
    moveTo(nextOpenSlot(checkSlots(text, empty, new Set(), level).words, refWords.length - 1));
    setRevealed(new Set());
    setChecked(false);
    setReported(false);
    setScore(undefined);
    setGained(0);
    setStuck(-1);
    clearArm();
    onDraft(null);
    focusInput();
    onRetry?.();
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

  const activeOpen = !result.done && !!result.words[activeSlot] && isOpenWord(result.words[activeSlot]);
  const showHeader = !compact || result.done || checked;
  const btnCompact: ViewStyle | undefined = compact ? { minHeight: 42, paddingVertical: 9 } : undefined;
  const milestoneColor = milestone >= 10 ? C.gem : C.coralText;

  const wordsContent = result.words.map((w, k) => {
    const { lead, core, trail } = splitDisplayPunct(w.text);

    if (result.done) {
      const isGiven = w.state === "given";
      const isRevealed = w.state === "revealed";
      const bg = isRevealed ? C.goldSoft : isGiven ? "transparent" : alpha(C.ok, 0.1);
      const fg = isRevealed ? C.amber : isGiven ? C.text : C.okText;
      const line = isRevealed ? alpha(C.gold, 0.65) : isGiven ? C.border : alpha(C.ok, 0.5);
      return (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", minHeight: 34 }}>
          {!!lead && <Text style={{ color: C.muted, fontSize: 16, lineHeight: 21 }}>{lead}</Text>}
          <Pressable
            onPress={() => onWord(w.text)}
            hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
            accessibilityRole="button"
            accessibilityLabel={w.text}
            style={({ pressed }) => ({
              minHeight: 32,
              paddingHorizontal: isGiven ? 2 : 6,
              paddingVertical: 3,
              borderRadius: 7,
              justifyContent: "center",
              backgroundColor: pressed ? C.card2 : bg,
            })}
          >
            <Text style={{ color: fg, fontSize: 16, lineHeight: 21, fontWeight: isGiven ? "600" : "700" }}>{core}</Text>
            <View style={{ height: 1.5, borderRadius: 1, marginTop: 1, backgroundColor: line }} />
          </Pressable>
          {!!trail && <Text style={{ color: C.muted, fontSize: 16, lineHeight: 21 }}>{trail}</Text>}
        </View>
      );
    }

    if (w.state === "given") {
      return (
        <View key={k} style={{ minHeight: 36, borderWidth: 1, borderColor: "transparent", paddingHorizontal: 2, justifyContent: "center" }}>
          <Text style={{ color: C.text, fontSize: 16, lineHeight: 20, fontWeight: "600" }}>{w.text}</Text>
        </View>
      );
    }

    const shown = w.state === "correct" || w.state === "revealed";
    const b = BOX[shown || checked ? w.state : "hint"];
    const isActive = k === activeSlot && focused;
    const typed = slots[k];
    const hint = !shown && !typed && !isActive ? hintFor(w.text, level) : "";
    const label = shown ? core : typed || hint;
    const isHint = !shown && !typed && !!hint;
    const fg = typed && !shown && !checked ? C.text : b.fg;

    return (
      <Stick key={k} on={k === stuck} reduce={reduce}>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 36 }}>
          {!!lead && <Text style={{ color: C.muted, fontSize: 16, lineHeight: 20, marginRight: 1 }}>{lead}</Text>}
          <Pressable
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
              paddingHorizontal: 9,
              minHeight: 36,
              minWidth: 46,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {!!label && (
              <Text
                style={{
                  flexShrink: 1,
                  color: fg,
                  fontWeight: isHint ? "600" : "700",
                  fontSize: 16,
                  lineHeight: 20,
                  letterSpacing: isHint ? 1.1 : 0,
                }}
              >
                {label}
              </Text>
            )}
            {isActive && <View style={{ width: 2, height: 17, marginLeft: 1, borderRadius: 1, backgroundColor: C.accent }} />}
          </Pressable>
          {!!trail && <Text style={{ color: C.muted, fontSize: 16, lineHeight: 20, marginLeft: 1 }}>{trail}</Text>}
        </View>
      </Stick>
    );
  });

  return (
    <View style={{ gap: compact ? 10 : 12 }}>
      {milestone > 0 && (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{
            position: "absolute",
            top: 6,
            alignSelf: "center",
            zIndex: 20,
            opacity: pop,
            transform: [{ scale: reduce ? 1 : pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderRadius: 999,
            paddingHorizontal: 16,
            paddingVertical: 9,
            borderWidth: 1,
            borderColor: alpha(milestoneColor, 0.5),
            backgroundColor: C.card,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "900", color: milestoneColor }}>🔥 {t("dict.combo", { n: milestone })}</Text>
          {onHint && <Text style={{ fontSize: 12, fontWeight: "700", color: milestoneColor }}>{t("dict.comboNext", { n: comboPoints(milestone) })}</Text>}
        </Animated.View>
      )}

      <View style={{ ...STICKER, backgroundColor: C.card, borderRadius: R.lg, padding: compact ? 12 : 14, gap: compact ? 10 : 12 }}>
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
                <View style={{ width: 36, height: 36, transform: [{ scaleX: -1 }] }}>
                  {reduce ? <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 36, height: 36 }} /> : <AnimatedMascot size={36} />}
                </View>
              </Animated.View>
            )}
            <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: lowScore || (checked && !result.done) ? C.amber : C.text, fontWeight: "700", fontSize: 14, lineHeight: 20 }}>
              {say}
              {gained > 0 && <Text style={{ color: C.gem, fontWeight: "800" }}>{` · ${t("dict.point", { n: gained })}`}</Text>}
            </Text>
          </View>
        )}

        {result.done ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>{wordsContent}</View>
        ) : (
          <Pressable onPress={focusInput} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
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
              {showTranslation && !!translation && <Text style={{ color: C.muted, fontSize: 14.5, lineHeight: 21 }}>{translation}</Text>}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ flex: 1, color: C.muted, fontSize: 12 }} numberOfLines={1}>
                  {t("dict.tapWord")}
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
                    <SymbolView name="translate" size={13} tintColor={showTranslation ? C.muted : C.accentText} />
                    <Text style={{ color: showTranslation ? C.muted : C.accentText, fontSize: 12, fontWeight: "700" }}>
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
                        width: 40,
                        height: 36,
                        borderRadius: R.sm,
                        borderWidth: 1,
                        borderColor: C.line,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: pressed ? C.border : C.card2,
                      })}
                    >
                      <Text maxFontSizeMultiplier={1.2} style={{ color: C.text, fontSize: 17, fontWeight: "700" }}>
                        {ch}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Text style={{ flex: 1, color: checked ? C.amber : C.muted, fontSize: 12, lineHeight: 17 }} numberOfLines={2}>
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
                    height: 36,
                    paddingHorizontal: 10,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: armReveal ? C.gold : C.border,
                    backgroundColor: armReveal ? C.goldSoft : pressed ? C.border : C.card2,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                  })}
                >
                  <SymbolView name={armReveal ? "eye.fill" : "eye"} size={13} tintColor={armReveal ? C.amber : C.muted} weight="semibold" />
                  <Text maxFontSizeMultiplier={1.2} style={{ color: armReveal ? C.amber : C.text, fontSize: 12.5, fontWeight: armReveal ? "800" : "700" }}>
                    {armReveal ? t("dict.revealArm") : t("dict.revealShort")}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Hàng nút hành động ngang: khi điểm câu < 50% (lowScore) tự đảo "Làm lại" lên Primary để nhắc luyện lại câu khó */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {!result.done ? (
          <>
            <Button
              title={t("dict.showAllShort")}
              variant="plain"
              onPress={() => reveal(result.words.map((_, k) => k))}
              style={{ flex: 1, ...btnCompact }}
            />
            <Button title={t("dict.check")} variant="primary" onPress={submit} style={{ flex: 1.45, ...btnCompact }} />
          </>
        ) : lowScore ? (
          <>
            <Button
              title={t("dict.retryShort")}
              variant="primary"
              icon={<SymbolView name="arrow.counterclockwise" size={14} tintColor={C.onAccent} weight="bold" />}
              onPress={retry}
              style={{ flex: 1.35, ...btnCompact }}
            />
            <Button title={t("dict.nextShort")} variant="plain" disabled={!hasNext} onPress={submit} style={{ flex: 1, ...btnCompact }} />
          </>
        ) : (
          <>
            {result.total > 0 && (
              <Button
                title={t("dict.retryShort")}
                variant="plain"
                icon={<SymbolView name="arrow.counterclockwise" size={14} tintColor={C.text} weight="semibold" />}
                onPress={retry}
                style={{ flex: 1, ...btnCompact }}
              />
            )}
            <Button title={t("dict.nextShort")} variant="primary" disabled={!hasNext} onPress={submit} style={{ flex: 1.5, ...btnCompact }} />
          </>
        )}
      </View>
    </View>
  );
}
