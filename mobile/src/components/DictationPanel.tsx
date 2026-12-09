import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Text, TextInput } from "./Text";
import { SymbolView } from "expo-symbols";
import { checkSlots, comboMilestone, comboPoints, dictationWordCount, givenWordIndices, hintFor, isOpenWord, nextOpenSlot, slotForTyped, slotsFromInput, splitWords, type DictationLevel, type WordState } from "@shared/dictation";
import { AnimatedMascot } from "./Mascot";
import { ExpIcon, useReduceMotion } from "./Points";
import { Button } from "./ui";
import { C, STICKER, alpha, themed } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { haptic } from "@/lib/haptics";

const BOX = themed((): Record<WordState | "hint", { border: string; bg: string; fg: string }> => ({
  correct: { border: alpha(C.ok, 0.6), bg: C.okSoft, fg: C.okText },
  close: { border: C.goldDark, bg: C.goldSoft, fg: C.amber },
  wrong: { border: C.red, bg: C.redSoft, fg: C.redText },
  missing: { border: alpha(C.red, 0.6), bg: "transparent", fg: C.muted },
  revealed: { border: alpha(C.gold, 0.6), bg: alpha(C.gold, 0.05), fg: C.amber },
  given: { border: C.border, bg: C.card2, fg: C.text },
  hint: { border: C.border, bg: C.card, fg: C.muted },
}));
const TILT = ["-1.5deg", "1deg", "-0.5deg", "1.5deg"];

/** Từ vừa gõ đúng: "dán" sticker xuống ô */
function Stick({ on, reduce, children }: { on: boolean; reduce: boolean; children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduce) return;
    scale.setValue(1.22);
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
  }, [on, reduce, scale]);
  return <Animated.View style={{ alignItems: "center", maxWidth: "100%", transform: [{ scale }] }}>{children}</Animated.View>;
}

const UMLAUTS = ["ä", "ö", "ü", "ß"];

/** Bản nháp 1 câu: chữ đã gõ + các từ đã bấm xem — giữ lại khi chuyển sang câu khác rồi quay về */
export type DictDraft = { input: string; revealed: number[] };

/**
 * Nghe chép chính tả 1 câu (bản di động của components/DictationPanel.tsx trên web).
 * Mỗi từ là 1 ô, gõ thẳng vào ô đang chọn (ô nhập thật ẩn đi); gõ đúng thì tự nhảy ô — không cần dấu cách, phím cách chỉ phát / dừng video.
 * Từ sai thì chạm ô khác để đổi ô; "Kiểm tra" để xem từ sai / thiếu; chạm 👁 phía trên ô để xem từ (tính là lỗi, có tài khoản thì −2 điểm: `onHint`).
 * Câu đã làm xong (`saved`, kể cả lưu trên server từ lần trước) → hiện đủ câu + điểm, có nút "Làm lại";
 * chạm vào từ để tra nghĩa (`onWord`), có bản dịch câu nếu đang bật dịch.
 * `onEarn` gọi mỗi lần gõ, trả về số điểm vừa được (+1 mỗi từ đúng mới) → hiện "+N điểm".
 * Đang gõ: hàng phím ä ö ü ß chèn vào ô đang chọn. `autoFocus`: sang câu mới khi bàn phím đang mở → gõ tiếp luôn.
 */
export function DictationPanel({
  text,
  level,
  onReplay,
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
  autoFocus,
}: {
  text: string;
  level: DictationLevel;
  onReplay: () => void;
  onTogglePlay: () => void; // phím cách khi đang gõ: phát / dừng video
  onNext: () => void;
  onRetry?: () => void;
  onDone: (correct: number, total: number) => void;
  onEarn?: (correct: number, total: number, input: string, revealed: number[]) => number; // input, revealed: câu đang chép + các từ đã xem, server chấm lại
  streak?: number;
  onBreakStreak?: () => void;
  hasNext: boolean;
  draft?: DictDraft; // bản nháp lần trước (trong phiên học này)
  saved?: { correct: number; total: number }; // kết quả đã lưu của câu này
  onDraft: (d: DictDraft | null) => void;
  onHint?: (n: number) => void; // vừa chạm xem n từ → các từ đó không được Exp (chỉ khi có tài khoản)
  onWord: (word: string) => void; // câu đã xong: chạm vào từ → bảng tra từ
  translation?: string; // bản dịch câu (chỉ hiện khi đã xong)
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const { tablet } = useLayout();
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
  const [active, setActive] = useState(() => nextOpenSlot(result.words, result.words.length - 1)); // ô đang gõ
  const activeSlot = !result.done && result.words[active] && !isOpenWord(result.words[active]) ? nextOpenSlot(result.words, active) : active;
  const [reported, setReported] = useState(!!savedForLevel);
  // Điểm hiển thị: lần làm này (nếu vừa làm xong) hoặc điểm đã lưu
  const [score, setScore] = useState(savedForLevel);
  const [gained, setGained] = useState(0); // điểm vừa được ở câu này
  const [stuck, setStuck] = useState(-1); // ô vừa gõ đúng → hiệu ứng dán sticker
  // Chuỗi vừa vượt mốc 5 / 10 / 20 → khung "Combo n!" nổi lên trong chốc lát + rung. Mở câu với chuỗi sẵn có thì không báo lại
  const [milestone, setMilestone] = useState(0);
  const [pop] = useState(() => new Animated.Value(0));
  const prevStreak = useRef(streak);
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
  // Linh vật học cùng: gõ đúng 1 từ thì nhảy, kiểm tra còn sai thì lắc đầu, vừa xong câu thì bật cao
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
  // Số từ đã bấm xem
  const revealedCount = result.words.filter((w) => w.state === "revealed").length;
  const [focused, setFocused] = useState(!!autoFocus);
  const [holdTip, setHoldTip] = useState(false); // chạm nhanh vào mắt → nhắc "giữ để xem"
  const holdTipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(holdTipTimer.current), []);
  const inputRef = useRef<TextInput>(null);
  const focusInput = () => inputRef.current?.focus();
  // Vừa nhảy ô: JS xoá ô nhập nhưng gõ nhanh thì bản gốc có thể chưa kịp xoá ("also" + "n" → "alson") → cắt phần từ trước đi
  const justDone = useRef("");
  useEffect(() => {
    justDone.current = "";
  }, [activeSlot]);
  const moveTo = (k: number) => {
    if (k !== activeSlot && slots[activeSlot] && isOpenWord(result.words[activeSlot])) onBreakStreak?.();
    justDone.current = "";
    setActive(k);
  };

  const finish = (r = result, baseSlots = slots) => {
    if (!reported) {
      setReported(true);
      setChecked(true);
      setScore({ correct: r.correct, total: r.total });
      setSlots(baseSlots);
      if (r.total > 0) {
        haptic.success();
        hop(18);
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
    let fresh = raw;
    if (justDone.current && raw.length > justDone.current.length && raw.startsWith(justDone.current)) {
      fresh = raw.slice(justDone.current.length);
    }
    justDone.current = "";
    if (fresh === `${slots[activeSlot]} `) return onTogglePlay();
    const value = fresh.replace(/\s/g, "").replace(/^[^\p{L}\p{N}]+/u, ""); // dấu câu gõ theo thói quen ngay sau khi nhảy ô thì bỏ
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
        hop(8);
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
    onDraft(null);
    focusInput();
    onRetry?.();
  };
  /** Chạm xem các từ ks (bỏ qua từ đã gõ đúng / đã xem) → hiện từ, từ đó không được Exp */
  const reveal = (ks: number[]) => {
    const fresh = ks.filter((k) => isOpenWord(result.words[k]));
    if (!fresh.length) return;
    onBreakStreak?.();
    const r = change(slots, new Set([...revealed, ...fresh]));
    if (!isOpenWord(r.words[activeSlot])) setActive(nextOpenSlot(r.words, activeSlot));
    onHint?.(fresh.length);
  };
  const check = () => {
    setChecked(true);
    if (result.done) return;
    onBreakStreak?.();
    haptic.error();
    nope();
    setActive(nextOpenSlot(result.words, result.words.length - 1));
  };
  const submit = () => (result.done ? onNext() : check());

  const left = result.words.filter(isOpenWord).length;
  const solved = result.total - left; // số từ đã xong (đúng + đã xem)
  const shownScore = score ?? { correct: result.correct, total: result.total };
  const praise = t("review.praise").split("|");
  const nums = { c: shownScore.correct, n: shownScore.total };
  const say = result.done
    ? shownScore.total === 0
      ? t("dict.tapWord")
      : shownScore.correct === shownScore.total
        ? t("dict.sayPerfect", { ...nums, praise: praise[text.length % praise.length] })
        : t("dict.sayDone", { ...nums, r: revealedCount ? t("dict.revealed", { k: revealedCount }) : "" })
    : checked
      ? t("dict.sayPartial", { c: result.correct, n: result.total })
      : solved
        ? t("dict.sayLeft", { n: left })
        : t("dict.sayIdle");

  const milestoneColor = milestone >= 10 ? C.gem : C.coralText;
  return (
    <View style={{ gap: 12 }}>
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
            backgroundColor: C.card, // nền đặc: khung nổi đè lên linh vật / bong bóng thoại phía dưới
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "900", color: milestoneColor }}>🔥 {t("dict.combo", { n: milestone })}</Text>
          {onHint && <Text style={{ fontSize: 12, fontWeight: "700", color: milestoneColor }}>{t("dict.comboNext", { n: comboPoints(milestone) })}</Text>}
        </Animated.View>
      )}
      <View style={{ ...STICKER, backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {/* Linh vật lật lại để nhìn và "nói" về phía bong bóng thoại */}
          <Animated.View
            style={{
              transform: [{ translateY: lift }, { rotate: turn.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", "-9deg", "8deg", "-4deg", "0deg"] }) }],
            }}
          >
            <View style={{ width: 48, height: 48, transform: [{ scaleX: -1 }] }}>
              {reduce ? <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 48, height: 48 }} /> : <AnimatedMascot size={48} />}
            </View>
          </Animated.View>
          <View style={{ flexShrink: 1, justifyContent: "center" }}>
            <View
              style={{
                position: "absolute",
                left: -5,
                width: 11,
                height: 11,
                backgroundColor: C.card,
                borderLeftWidth: 1.5,
                borderBottomWidth: 1.5,
                borderColor: C.border,
                transform: [{ rotate: "45deg" }],
                zIndex: 1,
              }}
            />
            <View style={{ borderWidth: 1.5, borderColor: C.border, borderRadius: 12, backgroundColor: C.card, paddingHorizontal: 10, paddingVertical: 6 }}>
              <Text accessibilityLiveRegion="polite" style={{ color: C.text, fontWeight: "800", fontSize: 13 }}>
                {say}
              </Text>
            </View>
          </View>
          {streak >= 2 && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 2,
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderWidth: 1,
                borderColor: streak >= 10 ? alpha(C.gem, 0.5) : streak >= 5 ? alpha(C.coral, 0.5) : alpha(C.goldDark, 0.5),
                backgroundColor: streak >= 10 ? alpha(C.gem, 0.12) : streak >= 5 ? alpha(C.coral, 0.12) : C.goldSoft,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "800", color: streak >= 10 ? C.gem : streak >= 5 ? C.coralText : C.amber }}>
                🔥 {streak}{onHint && comboPoints(streak) > 1 ? ` · +${comboPoints(streak)}` : ""}
              </Text>
              {onHint && comboPoints(streak) > 1 && <ExpIcon size={14} />}
            </View>
          )}
          <Pressable onPress={onReplay} hitSlop={6} style={{ marginLeft: "auto" }}>
            <Text style={{ color: C.link, fontWeight: "800", fontSize: 12 }}>{t("dict.replay")}</Text>
          </Pressable>
        </View>

        {/* Tiến độ câu: thanh phẳng màu "đúng" như .progress của web */}
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.card2, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: result.total, now: solved }}>
          <View style={{ width: `${result.total ? (solved / result.total) * 100 : 0}%`, height: "100%", borderRadius: 4, backgroundColor: C.ok }} />
        </View>

        {/* Ô từng từ: chưa gõ → gợi ý theo mức độ (đáp án ẩn), gõ tới đâu hiện trong ô tới đó; mắt phía trên ô để xem từ; xong → chạm để tra từ */}
        <Pressable onPress={focusInput} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8, rowGap: 18, paddingTop: 10 }}>
          <TextInput
            ref={inputRef}
            accessibilityLabel={t("dict.typeWhat")}
            value={slots[activeSlot] ?? ""}
            onChangeText={type}
            onSubmitEditing={submit}
            onKeyPress={({ nativeEvent: { key } }) => {
              // Ô trống → lùi về ô trước đang mở (bỏ qua từ đã đúng / đã xem / hiện sẵn)
              if (key !== "Backspace" || slots[activeSlot] || result.done) return;
              for (let k = activeSlot - 1; k >= 0; k--) {
                const w = result.words[k];
                if (w && isOpenWord(w)) return moveTo(k);
              }
            }}
            autoFocus={autoFocus}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            submitBehavior="submit"
            returnKeyType={result.done ? "next" : "done"}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            caretHidden
            style={{ position: "absolute", top: 0, left: 0, width: 1, height: 1, opacity: 0 }}
          />
          {result.words.map((w, k) => {
            const shown = w.state === "correct" || w.state === "revealed" || w.state === "given";
            const b = BOX[shown || checked ? w.state : "hint"];
            const isActive = k === activeSlot && focused && !result.done;
            const typed = slots[k];
            const label = shown ? w.text : typed || (isActive ? "" : hintFor(w.text, level));
            const fg = typed && !shown && !checked ? C.text : b.fg;
            return (
              <Stick key={k} on={k === stuck} reduce={reduce}>
                <Pressable
                  disabled={(w.state === "revealed" || w.state === "given") && !result.done}
                  onPress={() => {
                    if (result.done) return onWord(w.text);
                    moveTo(k);
                    focusInput();
                  }}
                  accessibilityLabel={shown ? w.text : typed || t("dict.hiddenWord")}
                  style={{
                    flexDirection: "row",
                    borderColor: isActive ? C.link : typed && !shown && !checked ? alpha(C.inkLine, 0.6) : b.border,
                    backgroundColor: isActive ? C.card : b.bg,
                    borderWidth: 1.5,
                    borderStyle: !shown && !typed && !isActive && (!checked || w.state === "missing") ? "dashed" : "solid",
                    borderRadius: 12,
                    
                    transform: w.state === "correct" ? [{ rotate: TILT[k % TILT.length] }] : isActive ? [{ translateY: -2 }] : undefined,
                    paddingHorizontal: 8,
                    minHeight: 32,
                    minWidth: 40,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {!!label && <Text style={{ flexShrink: 1, color: fg, fontFamily: "Menlo", fontWeight: "700", fontSize: 15 }}>{label}</Text>}
                  {isActive && <View style={{ width: 2, height: 16, marginLeft: 1, backgroundColor: C.link }} />}
                </Pressable>
                {k === activeSlot && isOpenWord(w) && !result.done && (
                  <Pressable
                    // Giữ mới mở (chạm nhầm khi đổi ô không mất Exp); chạm nhanh chỉ nhắc "giữ để xem"
                    onLongPress={() => {
                      haptic.firm();
                      setHoldTip(false);
                      reveal([k]);
                    }}
                    delayLongPress={450}
                    onPress={() => {
                      haptic.tap();
                      setHoldTip(true);
                      clearTimeout(holdTipTimer.current);
                      holdTipTimer.current = setTimeout(() => setHoldTip(false), 1600);
                    }}
                    hitSlop={5}
                    accessibilityRole="button"
                    accessibilityLabel={t("dict.revealWord")}
                    accessibilityHint={t("dict.holdToReveal")}
                    accessibilityActions={[{ name: "activate" }]}
                    onAccessibilityAction={() => reveal([k])}
                    style={({ pressed }) => ({
                      position: "absolute",
                      top: -13,
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: pressed ? C.gold : C.border,
                      backgroundColor: pressed ? alpha(C.gold, 0.25) : C.card,
                      alignItems: "center",
                      justifyContent: "center",
                      transform: [{ scale: pressed ? 1.25 : 1 }],
                    })}
                  >
                    <SymbolView name="eye" size={12} tintColor={C.text} />
                  </Pressable>
                )}
                {k === activeSlot && holdTip && isOpenWord(w) && !result.done && (
                  <View
                    pointerEvents="none"
                    style={{ position: "absolute", top: -40, alignSelf: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: C.text, zIndex: 10 }}
                  >
                    <Text numberOfLines={1} style={{ color: C.background, fontSize: 12, fontWeight: "700" }}>
                      {t("dict.holdToReveal")}
                    </Text>
                  </View>
                )}
              </Stick>
            );
          })}
        </Pressable>

        {/* Đang gõ: phím chữ Đức (bàn phím tiếng Việt / tiếng Anh không có sẵn) */}
        {focused && !result.done && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {UMLAUTS.map((ch) => (
              <Pressable
                key={ch}
                onPress={() => {
                  justDone.current = "";
                  type((slots[activeSlot] ?? "") + ch);
                }}
                accessibilityLabel={ch}
                style={({ pressed }) => ({
                  width: 40,
                  height: 34,
                  borderRadius: 9,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: pressed ? C.border : C.card2,
                })}
              >
                <Text style={{ color: C.text, fontSize: 17, fontWeight: "700" }}>{ch}</Text>
              </Pressable>
            ))}
            <Text style={{ flex: 1, color: C.muted, fontSize: 12, textAlign: "right" }} numberOfLines={1}>
              {t("dict.umlautTip")}
            </Text>
          </View>
        )}
      </View>

      {result.done && translation && <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21 }}>{translation}</Text>}
      {gained > 0 && (
        <View
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingLeft: 3,
            paddingRight: 9,
            paddingVertical: 2,
            borderRadius: 999,
            backgroundColor: alpha(C.gem, 0.15),
          }}
        >
          <ExpIcon size={16} />
          <Text style={{ color: C.gem, fontWeight: "800", fontSize: 12 }}>{t("dict.point", { n: gained })}</Text>
        </View>
      )}
      <Text style={{ color: C.muted, fontSize: 12 }}>
        {checked
          ? result.done
            ? t("dict.tapWord")
            : t("dict.fixHint")
          : onHint
            ? t("dict.tapHintCost")
            : t("dict.tapHint")}
      </Text>

      {/* Nút chính (Kiểm tra / Câu tiếp) đứng trước; "Hiện tất cả" (bỏ cuộc) chỉ là nút phụ. iPad: 2 nút cạnh nhau, nút chính rộng hơn */}
      <View style={{ flexDirection: tablet ? "row" : "column", gap: 12 }}>
        <Button
          title={result.done ? t("dict.next") : t("dict.check")}
          variant="primary"
          disabled={result.done && !hasNext}
          onPress={submit}
          style={tablet ? { flex: 2 } : undefined}
        />
        {result.done ? (
          result.total > 0 && <Button title={t("dict.retry")} variant="plain" onPress={retry} style={tablet ? { flex: 1 } : undefined} />
        ) : (
          <Button
            title={t("dict.showAll")}
            variant="plain"
            onPress={() => reveal(result.words.map((_, k) => k))}
            style={tablet ? { flex: 1 } : undefined}
          />
        )}
      </View>
    </View>
  );
}
