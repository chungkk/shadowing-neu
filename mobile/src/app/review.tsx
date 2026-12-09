import { useAudioPlayer } from "expo-audio";
import { KeyboardAvoid } from "@/components/KeyboardAvoid";
import { Mascot, MascotMessage } from "@/components/Mascot";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, View, type ViewStyle } from "react-native";
import { DISPLAY, Text, TextInput } from "@/components/Text";
import { haptic } from "@/lib/haptics";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  buildQueue,
  canCloze,
  checkOrder,
  checkTyped,
  findWord,
  insertLater,
  isPhrase,
  isRecall,
  isSentence,
  newStep,
  resolveStep,
  shuffle,
  spokenWord,
  typingMask,
  type Kind,
  type Step,
  bareWord,
} from "@shared/review";
import { isDue } from "@shared/srs";
import { WordSheet } from "@/components/WordSheet";
import { Button, Cta, ErrorText, styles } from "@/components/ui";
import { api, type Stats, type VocabItem } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type TFn } from "@/lib/i18n";
import { masteryMeta, masteryOfItem } from "@/lib/mastery";
import type { Mastery } from "@shared/srs";
import { CONTENT_MAX, FORM_MAX, useLayout } from "@/lib/layout";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { useLookup } from "@/lib/useLookup";
import { groupBySaved } from "@/lib/vocabGroups";
import { reportDayStreak } from "@/lib/points";
import { promptDailyReminderOnce } from "@/lib/reminders";
import { C, STICKER, alpha, themed } from "@/lib/theme";

/** Mục sổ từ kèm lịch ôn (server cũ không gửi → từ mới) */
type Word = VocabItem & { stage: number; dueAt: number | null };

const pad = (n: number) => String(n).padStart(2, "0");

const say = (text: string, slow?: boolean) => speakGerman(text, { slow }).catch(() => {});

// ---- Thành phần giao diện ----

type Tone = "idle" | "sel" | "right" | "wrong" | "dim";
const TONES = themed((): Record<Tone, { border: string; bg: string; fg: string }> => ({
  idle: { border: C.border, bg: C.card, fg: C.text },
  sel: { border: C.accent, bg: C.accentSoft, fg: C.accentText },
  right: { border: C.ok, bg: C.okSoft, fg: C.okText },
  wrong: { border: C.red, bg: C.redSoft, fg: C.redText },
  dim: { border: C.line, bg: C.card2, fg: C.muted },
}));

/** Ô / nút phẳng (như .btn của web): viền 1.5px theo trạng thái, bấm = co nhẹ */
function Tile({
  tone = "idle",
  onPress,
  disabled,
  children,
  style,
}: {
  tone?: Tone;
  onPress?: () => void;
  disabled?: boolean;
  children: ReactNode;
  style?: ViewStyle;
}) {
  const c = TONES[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          borderWidth: 1.5,
          borderRadius: 14,
          borderColor: c.border,
          backgroundColor: c.bg,
          opacity: tone === "dim" ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

const tileText = (tone: Tone, size = 18) => ({ color: TONES[tone].fg, fontSize: size, fontWeight: "700" as const });

/** Câu ví dụ: che từ (khi hỏi), điền từ đang chọn, hoặc tô đậm */
/** Tra từ trong buổi ôn: null = đang hỏi (không cho tra kẻo lộ đáp án) */
const LookupCtx = createContext<((word: string, context: string) => void) | null>(null);
const cleanWord = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Đoạn chữ mà mỗi từ chạm được để tra (khi đang cho tra) */
function Words({ text, context }: { text: string; context: string }) {
  const look = use(LookupCtx);
  if (!look) return text;
  return text.split(/(\s+)/).map((p, k) =>
    cleanWord(p) ? (
      <Text key={k} onPress={() => look(cleanWord(p), context)} suppressHighlighting={false}>
        {p}
      </Text>
    ) : (
      p
    ),
  );
}

/** Từ chính (chữ to) — chạm để mở bảng giải thích khi đang cho tra */
function HeadWord({ word, context, children }: { word: string; context: string; children: ReactNode }) {
  const look = use(LookupCtx);
  return (
    <Pressable disabled={!look} onPress={() => look?.(word, context || word)} accessibilityRole={look ? "button" : undefined}>
      {children}
    </Pressable>
  );
}

function Context({ text, word, blank, fill, size = 15, color = C.muted }: { text: string; word: string; blank?: boolean; fill?: string | null; size?: number; color?: string }) {
  const look = use(LookupCtx);
  const at = findWord(text, word.trim());
  const base = { color, fontSize: size, lineHeight: size * 1.6 };
  if (!at) return <Text style={base}><Words text={text} context={text} /></Text>;
  const [i, end] = at;
  return (
    <Text style={base}>
      <Words text={text.slice(0, i)} context={text} />
      {blank ? (
        <Text style={{ color: fill ? C.phrase : C.muted, fontWeight: "800", textDecorationLine: "underline" }}>
          {fill ? ` ${fill} ` : " " + "_".repeat(Math.min(Math.max(end - i, 5), 12)) + " "}
        </Text>
      ) : (
        <Text style={{ color: C.amber, fontWeight: "700" }} onPress={look ? () => look(word.trim(), text) : undefined}>
          {text.slice(i, end)}
        </Text>
      )}
      <Words text={text.slice(end)} context={text} />
    </Text>
  );
}

function SpeakButton({ text, big }: { text: string; big?: boolean }) {
  const { t } = useI18n();
  if (big)
    return (
      <Tile onPress={() => say(text)} style={{ width: 56, height: 56 }}>
        <SymbolView name="speaker.wave.2.fill" size={26} tintColor={C.phrase} />
      </Tile>
    );
  return (
    <Pressable onPress={() => say(text)} hitSlop={10} accessibilityLabel={t("vocab.listen")}>
      <SymbolView name="speaker.wave.2.fill" size={20} tintColor={C.phrase} />
    </Pressable>
  );
}

/** Nút loa to + nút nghe chậm (dạng nghe) */
function ListenButtons({ word }: { word: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 14 }}>
      <Pressable
        onPress={() => say(word)}
        style={({ pressed }) => ({
          width: 104,
          height: 104,
          borderRadius: 16,
          backgroundColor: C.buttonBg,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <SymbolView name="speaker.wave.3.fill" size={48} tintColor={C.onAccent} />
      </Pressable>
      <Tile onPress={() => say(word, true)} style={{ width: 60, height: 60 }}>
        <SymbolView name="tortoise.fill" size={26} tintColor={C.phrase} />
      </Tile>
    </View>
  );
}

const Big = ({ children, color = C.text, size = 32 }: { children: ReactNode; color?: string; size?: number }) => (
  <Text style={{ color, fontSize: size, fontWeight: "800", textAlign: "center" }}>{children}</Text>
);

type Feedback = { ok: boolean; note?: string; combo: number };
type Graded = { item: Word; correct: boolean; stage?: number; mastery?: Mastery };

const SOUND_KEY = "review-sound";

const PROMPT_KEY: Record<Kind, Parameters<TFn>[0]> = {
  intro: "review.k.intro",
  "choose-meaning": "review.k.chooseMeaning",
  "listen-choose": "review.k.listenChoose",
  "choose-word": "review.k.chooseWord",
  "cloze-bank": "review.k.clozeBank",
  tiles: "review.k.tiles",
  type: "review.k.type",
  "cloze-type": "review.k.clozeType",
  "listen-type": "review.k.listenType",
  match: "review.k.match",
  order: "review.k.order",
  "listen-order": "review.k.listenOrder",
  flash: "review.k.flash",
};

/** Đề bài riêng khi mục cần ôn là câu đánh dấu sao */
const PROMPT_SENTENCE: Partial<Record<Kind, Parameters<TFn>[0]>> = {
  intro: "review.s.intro",
  "choose-meaning": "review.s.chooseMeaning",
  "listen-choose": "review.s.listenChoose",
  "choose-word": "review.s.chooseWord",
  flash: "review.s.flash",
};

/**
 * Buổi ôn kiểu bài học Duolingo, theo lịch lặp lại ngắt quãng (logic dùng chung với web: @shared/review):
 * - Từ mới: làm quen → chọn nghĩa → nhận diện lần 2 (nghe / điền câu) → tự xếp chữ / viết ra.
 * - Từ đã học: dạng bài khó dần theo mức nhớ; xen bài ghép cặp các từ vừa gặp.
 * - Lần hỏi đầu tiên của mỗi từ được chấm vào lịch ôn; từ sai được hỏi lại vài thẻ sau cho tới khi đúng.
 */
function Session({ items, pool, onClose }: { items: Word[]; pool: Word[]; onClose: (changed: boolean) => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const okSound = useAudioPlayer(require("@/assets/sounds/correct.wav"));
  const badSound = useAudioPlayer(require("@/assets/sounds/wrong.wav"));
  const [sound, setSound] = useState(() => SecureStore.getItem(SOUND_KEY) !== "0");
  const [streak, setStreak] = useState(0); // chuỗi ngày ôn (server, cùng số với màn Thống kê) — lấy khi xong buổi
  const sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null); // đọc từ sau tiếng đúng / sai
  const pending = useRef<Promise<unknown>[]>([]); // các lần chấm đang gửi → đợi xong rồi mới hỏi chuỗi ngày
  const answeredStepRef = useRef<number | null>(null);
  const advancingPosRef = useRef<number | null>(null);
  const [queue, setQueue] = useState(() => {
    const q = buildQueue(items);
    return q.length ? [resolveStep(q[0], pool, true), ...q.slice(1)] : q;
  });
  const [pos, setPos] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // Câu trả lời đang làm
  const [sel, setSel] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [built, setBuilt] = useState<number[]>([]); // chỉ số các ô chữ đã xếp
  const [hint, setHint] = useState(0); // số chữ cái đầu đã gợi ý
  const [flipped, setFlipped] = useState(false);
  const [matched, setMatched] = useState<number[]>([]);
  const [pick, setPick] = useState<{ side: "l" | "r"; id: number } | null>(null);
  const [badPair, setBadPair] = useState<string[]>([]); // ["l<id>", "r<id>"] vừa ghép sai
  // Kết quả buổi ôn
  const [graded, setGraded] = useState<Graded[]>([]);
  const [practice, setPractice] = useState(false); // luyện thêm từ sai: không chấm lại vào lịch ôn
  const [changed, setChanged] = useState(false); // đã chấm vào lịch ôn → quay lại thì tải lại sổ từ
  const [unsaved, setUnsaved] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xp, setXp] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [finishedAt, setFinishedAt] = useState<number | null>(null);

  // Tra từ: chạm từ chính / từ trong câu (sau khi trả lời, ở thẻ làm quen, hoặc thẻ đã lật) → bảng giải thích
  const look = useLookup(pool);
  const lookUp = (word: string, context: string) => look.open(word, context, undefined, v);

  // Đọc từ kèm mạo từ: tra theo sổ từ (cả phương án nhiễu); danh từ chưa biết mạo từ thì hỏi 1 lần lúc vào buổi ôn
  const [nouns, setNouns] = useState<Map<number, { gender: VocabItem["gender"]; singular: string; plural: string }>>(new Map());
  useEffect(() => {
    const ids = items.filter((x) => x.gender === "" && !isPhrase(x)).map((x) => x.id).slice(0, 40);
    if (!ids.length) return;
    let alive = true;
    api<{ items: { id: number; gender: VocabItem["gender"]; singular: string; plural: string }[] }>("/vocab/nouns", { method: "POST", body: { ids } })
      .then((r) => alive && setNouns(new Map(r.items.map((n) => [n.id, n]))))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [items]);
  const nounOf = useMemo(() => new Map(pool.map((p) => [p.word.trim().toLowerCase(), { ...p, ...nouns.get(p.id) }])), [pool, nouns]);
  const spoken = (word: string) => spokenWord(nounOf.get(word.trim().toLowerCase()) ?? { word });

  const step = queue[pos] as Step | undefined;
  const done = !step;
  const kind = step?.kind;
  const v = step?.item as Word;
  const typing = kind === "type" || kind === "cloze-type" || kind === "listen-type";
  const choosing = kind === "choose-meaning" || kind === "choose-word" || kind === "listen-choose" || kind === "cloze-bank";
  const ordering = kind === "order" || kind === "listen-order";
  const right = kind === "choose-meaning" ? v?.meaning.trim() : v && bareWord(v.word); // khớp nút đáp án (shared resolveStep bỏ dấu câu 2 đầu)
  const builtWord = built.map((i) => step?.tiles?.[i]).join("");
  const sentence = !!v && isSentence(v);
  // Câu dài → chữ nhỏ hơn từ lẻ
  const headSize = sentence ? 22 : 32;

  useEffect(() => {
    return () => {
      if (sayTimer.current) clearTimeout(sayTimer.current); // đóng màn ngay sau khi trả lời → không đọc từ nữa
      void stopSpeaking();
    };
  }, []);

  // Tự đọc khi tới thẻ làm quen / thẻ nghe
  useEffect(() => {
    if (kind === "listen-choose" || kind === "listen-type" || kind === "listen-order") say(spoken(v.word));
    else if (kind === "intro" && sound) say(spoken(v.word));
  }, [step?.id, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSound = () => {
    setSound(!sound);
    SecureStore.setItemAsync(SOUND_KEY, sound ? "0" : "1").catch(() => {});
  };

  const playSfx = (ok: boolean) => {
    const p = ok ? okSound : badSound;
    p.seekTo(0).catch(() => {});
    p.play();
  };

  const answer = (ok: boolean, note?: string) => {
    if (answeredStepRef.current === pos) return;
    answeredStepRef.current = pos;
    const s = step!;
    const nextCombo = ok ? combo + 1 : 0;
    if (ok) haptic.success();
    else haptic.error();
    setFeedback({ ok, note, combo: nextCombo });
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));
    if (ok) setXp((x) => x + (s.role === "graded" || s.role === "match" ? 10 : 5));
    if (sound) {
      playSfx(ok);
      if (kind !== "match") {
        if (sayTimer.current) clearTimeout(sayTimer.current);
        sayTimer.current = setTimeout(() => say(spoken(v.word)), 450);
      }
    }
    if (s.role === "graded") {
      const entry: Graded = { item: v, correct: ok };
      setGraded((g) => [...g, entry]);
      if (!practice) {
        setChanged(true);
        // Ghi kèm dạng bài: thẻ lật "Tôi biết" là tự khai báo → không tính làm bằng chứng thành thạo
        const submitReview = () =>
          api<{ stage: number; dueAt: number; mastery?: Mastery; dayStreak?: number; studiedToday?: boolean }>(`/vocab/${v.id}/review`, {
            method: "POST",
            body: { correct: ok, mode: "duolingo", exercise: s.kind, tz: new Date().getTimezoneOffset() },
          });
        const req = submitReview()
          .catch(() => new Promise<Awaited<ReturnType<typeof submitReview>>>((res, rej) => setTimeout(() => submitReview().then(res, rej), 2000)))
          .then((res) => {
            setGraded((g) => g.map((x) => (x === entry ? { ...x, stage: res.stage, mastery: res.mastery } : x)));
            if (user && res.dayStreak !== undefined) reportDayStreak(user.id, res.dayStreak, !!res.studiedToday);
          })
          .catch(() => setUnsaved((u) => u + 1));
        pending.current.push(req);
      }
    }
    if (kind === "match") return;
    let q = queue;
    if (!ok) q = insertLater(q, pos, 3, newStep({ role: "retry", item: v }));
    else if (s.role === "graded" && v.stage <= 2 && (!isPhrase(v) || isSentence(v)) && !isRecall(kind)) {
      // Từ còn non mà mới đúng ở dạng nhận diện → thêm lượt nhận diện khác (từ mới) và lượt tự viết ra
      if (v.stage === 0) q = insertLater(q, pos, 2, newStep({ role: "practice", item: v }));
      q = insertLater(q, pos, 5, newStep({ role: "reinforce", item: v }));
    }
    setQueue(q);
  };

  const check = () => {
    if (!step || feedback) return;
    if (choosing && sel) return answer(sel === right);
    if (kind === "tiles" && built.length) {
      const exact = builtWord === v.word.trim();
      return answer(exact || builtWord.toLowerCase() === v.word.trim().toLowerCase(), exact ? undefined : t("review.spelling", { w: v.word }));
    }
    if (ordering && built.length) {
      const c = checkOrder(built.map((i) => step.tiles![i]), v.word);
      return answer(c !== "wrong", c === "ok" ? t("review.orderOk", { w: v.word }) : undefined);
    }
    if (typing && typed.trim()) {
      const c = checkTyped(typed, v.word);
      const note = c === "almost" ? t("review.almost", { w: v.word }) : c === "ok" ? t("review.spelling", { w: v.word }) : undefined;
      return answer(c !== "wrong", note);
    }
  };

  const reset = () => {
    setFeedback(null);
    setSel(null);
    setTyped("");
    setBuilt([]);
    setHint(0);
    setFlipped(false);
    setMatched([]);
    setPick(null);
    setBadPair([]);
  };

  const next = () => {
    if (advancingPosRef.current === pos) return;
    advancingPosRef.current = pos;
    const n = pos + 1;
    if (queue[n]) setQueue((q) => q.map((s, i) => (i === n ? resolveStep(s, pool, true) : s)));
    else {
      // eslint-disable-next-line react-hooks/purity -- chỉ chạy khi bấm nút, không phải lúc render
      setFinishedAt(Date.now());
      // Chuỗi ngày ôn liên tiếp: server tính từ lịch sử ôn (gồm cả luyện nói) → đợi các lần chấm gửi xong
      if (!practice && graded.length) {
        Promise.allSettled(pending.current)
          .then(() => api<Stats>(`/stats?tz=${new Date().getTimezoneOffset()}`))
          .then((st) => setStreak(st.streak))
          .catch(() => {});
        if (user) setTimeout(() => void promptDailyReminderOnce(true), 650);
      }
    }
    setPos(n);
    reset();
  };

  const restart = (list: Word[]) => {
    answeredStepRef.current = null;
    advancingPosRef.current = null;
    const q = buildQueue(list);
    setQueue(q.length ? [resolveStep(q[0], pool, true), ...q.slice(1)] : q);
    setPos(0);
    reset();
    setGraded([]);
    setUnsaved(0);
    setPractice(true);
    setCombo(0);
    setBestCombo(0);
    setXp(0);
    setStartedAt(Date.now());
    setFinishedAt(null);
  };

  // Ghép cặp: chọn 1 ô mỗi bên; đúng thì cả 2 mờ đi, sai thì nháy đỏ
  const tapPair = (side: "l" | "r", id: number) => {
    if (feedback || matched.includes(id)) return;
    if (!pick || pick.side === side) return setPick({ side, id });
    setPick(null);
    if (pick.id === id) {
      const m = [...matched, id];
      setMatched(m);
      if (sound) say(spoken(step!.pairs!.find((p) => p.id === id)!.word));
      if (m.length === step!.pairs!.length) answer(true, t("review.matchedAll"));
    } else {
      setBadPair([pick.side + pick.id, side + id]);
      if (sound) playSfx(false);
      setTimeout(() => setBadPair([]), 450);
    }
  };

  const canLook = !!feedback || kind === "intro" || (kind === "flash" && flipped); // đang hỏi thì không cho tra
  const canCheck = (choosing && !!sel) || ((kind === "tiles" || ordering) && built.length > 0) || (typing && !!typed.trim());
  const firstTry = graded.filter((g) => g.correct).length;
  const wrong = graded.filter((g) => !g.correct);
  const seconds = finishedAt ? Math.round((finishedAt - startedAt) / 1000) : 0;

  // ---- Đề bài theo từng dạng ----
  const renderExercise = () => {
    if (!step || !kind) return null;
    const meaningBig = (
      <Big color={C.amber} size={sentence ? 22 : 32}>
        {v.meaning}
      </Big>
    );
    const clozeBox = (fill?: string | null) => (
      <View style={{ borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 8 }}>
        <Context text={v.context} word={v.word} blank={!feedback} fill={fill} size={19} color={C.text} />
        {!!v.meaning && <Text style={{ color: C.amber, fontSize: 14 }}>{t("review.meaning", { m: v.meaning })}</Text>}
      </View>
    );
    switch (kind) {
      case "intro":
        return (
          <View style={{ alignItems: "center", gap: 18 }}>
            <Text style={{ color: C.amber, fontWeight: "800", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>{t(sentence ? "review.newSentence" : "review.newWord")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <SpeakButton text={spoken(v.word)} big />
              <View style={{ flexShrink: 1 }}>
                <HeadWord word={v.word} context={v.context}>
                  <Big size={headSize}>{v.word}</Big>
                </HeadWord>
              </View>
            </View>
            <Text style={{ color: v.meaning ? C.amber : C.muted, fontSize: sentence ? 18 : 22, fontWeight: "700", textAlign: "center", fontStyle: v.meaning ? "normal" : "italic" }}>
              {v.meaning || t("vocab.noMeaning")}
            </Text>
            {!!v.context && (
              <View style={{ flexDirection: "row", gap: 8, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 16, padding: 14, alignSelf: "stretch" }}>
                <View style={{ flex: 1 }}>
                  <Context text={v.context} word={v.word} size={16} color={C.text} />
                </View>
                <SpeakButton text={v.context} />
              </View>
            )}
          </View>
        );
      case "choose-meaning":
      case "listen-choose":
      case "choose-word":
      case "cloze-bank":
        return (
          <View style={{ gap: 22 }}>
            {kind === "choose-meaning" && (
              <View style={{ alignItems: "center", gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <SpeakButton text={spoken(v.word)} big />
                  <View style={{ flexShrink: 1 }}>
                    <HeadWord word={v.word} context={v.context}>
                  <Big size={headSize}>{v.word}</Big>
                </HeadWord>
                  </View>
                </View>
                {!!v.context && <Context text={v.context} word={v.word} />}
              </View>
            )}
            {kind === "listen-choose" && <ListenButtons word={spoken(v.word)} />}
            {kind === "choose-word" && meaningBig}
            {kind === "cloze-bank" && clozeBox(sel)}
            <View style={{ gap: 10 }}>
              {step.options?.map((opt) => {
                const tone: Tone = !feedback ? (sel === opt ? "sel" : "idle") : opt === right ? "right" : sel === opt ? "wrong" : "dim";
                return (
                  <Tile
                    key={opt}
                    tone={tone}
                    disabled={!!feedback}
                    onPress={() => {
                      setSel(opt);
                      // Chọn từ tiếng Đức thì đọc lên cho quen tai (dạng nghe thì không, kẻo lộ đáp án)
                      if (sound && kind !== "choose-meaning" && kind !== "listen-choose") say(spoken(opt));
                    }}
                    style={{ paddingVertical: 15, paddingHorizontal: 16 }}
                  >
                    <Text style={[tileText(tone, 18), { textAlign: "center" }]}>{opt}</Text>
                  </Tile>
                );
              })}
            </View>
          </View>
        );
      case "tiles": {
        const lineTone: Tone = feedback ? (feedback.ok ? "right" : "wrong") : "idle";
        return (
          <View style={{ gap: 22 }}>
            {v.meaning ? meaningBig : canCloze(v) ? clozeBox() : <ListenButtons word={spoken(v.word)} />}
            {/* Hàng chữ đã xếp */}
            <View
              style={{
                minHeight: 70,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                alignItems: "center",
                gap: 6,
                paddingBottom: 10,
                borderBottomWidth: 2,
                borderColor: feedback ? TONES[lineTone].border : C.border,
              }}
            >
              {built.map((i) => (
                <Tile key={i} tone={lineTone} disabled={!!feedback} onPress={() => setBuilt((b) => b.filter((x) => x !== i))} style={{ minWidth: 44, height: 52, paddingHorizontal: 10 }}>
                  <Text style={tileText(lineTone, 24)}>{step.tiles![i]}</Text>
                </Tile>
              ))}
              {!built.length && <Text style={styles.muted}>{t("review.tilesHint")}</Text>}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
              {step.tiles!.map((c, i) =>
                built.includes(i) ? (
                  <View key={i} style={{ minWidth: 44, height: 52, borderRadius: 16, backgroundColor: C.card2 }} />
                ) : (
                  <Tile key={i} disabled={!!feedback} onPress={() => setBuilt((b) => (b.includes(i) ? b : [...b, i]))} style={{ minWidth: 44, height: 52, paddingHorizontal: 10 }}>
                    <Text style={tileText("idle", 24)}>{c}</Text>
                  </Tile>
                ),
              )}
              {!feedback && built.length > 0 && (
                <Pressable onPress={() => setBuilt((b) => b.slice(0, -1))} hitSlop={8} style={{ width: 44, height: 52, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name="delete.left" size={24} tintColor={C.muted} />
                </Pressable>
              )}
            </View>
          </View>
        );
      }
      case "type":
      case "cloze-type":
      case "listen-type":
        return (
          <View style={{ gap: 18 }}>
            {kind === "type" && meaningBig}
            {kind === "cloze-type" && clozeBox()}
            {kind === "listen-type" && <ListenButtons word={spoken(v.word)} />}
            <Text style={{ color: C.muted, fontSize: 18, letterSpacing: 5, textAlign: "center", fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) }}>
              {typingMask(v.word, hint)}
            </Text>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              editable={!feedback}
              autoFocus
              placeholder={t("review.typeHere")}
              placeholderTextColor={C.muted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={() => (feedback ? next() : check())}
              style={{
                borderWidth: 1.5,
                borderRadius: 14,
                borderColor: feedback ? TONES[feedback.ok ? "right" : "wrong"].border : C.border,
                backgroundColor: C.card,
                color: feedback ? TONES[feedback.ok ? "right" : "wrong"].fg : C.text,
                fontSize: 22,
                fontWeight: "700",
                textAlign: "center",
                paddingVertical: 14,
                textDecorationLine: feedback && !feedback.ok ? "line-through" : "none",
              }}
            />
            {!feedback && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                {["ä", "ö", "ü", "ß"].map((c) => (
                  <Tile key={c} onPress={() => setTyped((s) => s + c)} style={{ width: 46, height: 46 }}>
                    <Text style={tileText("idle", 20)}>{c}</Text>
                  </Tile>
                ))}
                <Tile
                  onPress={() => setHint((h) => Math.min(h + 1, v.word.length - 1))}
                  disabled={hint >= v.word.length - 1}
                  style={{ height: 46, paddingHorizontal: 12, flexDirection: "row", gap: 6 }}
                >
                  <SymbolView name="lightbulb.fill" size={16} tintColor={C.amber} />
                  <Text style={{ color: C.amber, fontWeight: "700" }}>{t("review.hint")}</Text>
                </Tile>
              </View>
            )}
          </View>
        );
      case "match": {
        const pairs = step.pairs!;
        const owner = (m: string) => pairs.find((p) => p.meaning.trim() === m)!.id;
        const tone = (side: "l" | "r", id: number): Tone =>
          matched.includes(id) ? "dim" : badPair.includes(side + id) ? "wrong" : pick?.side === side && pick.id === id ? "sel" : "idle";
        const cell = { minHeight: 64, paddingVertical: 10, paddingHorizontal: 8 };
        return (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, gap: 10 }}>
              {pairs.map((p) => (
                <Tile key={p.id} tone={tone("l", p.id)} disabled={matched.includes(p.id)} onPress={() => tapPair("l", p.id)} style={cell}>
                  <Text style={[tileText(tone("l", p.id), 17), { textAlign: "center" }]}>{p.word}</Text>
                </Tile>
              ))}
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              {step.options!.map((m) => {
                const id = owner(m);
                return (
                  <Tile key={m} tone={tone("r", id)} disabled={matched.includes(id)} onPress={() => tapPair("r", id)} style={cell}>
                    <Text style={[tileText(tone("r", id), 15), { textAlign: "center" }]}>{m}</Text>
                  </Tile>
                );
              })}
            </View>
          </View>
        );
      }
      case "order":
      case "listen-order": {
        const lineTone: Tone = feedback ? (feedback.ok ? "right" : "wrong") : "idle";
        const cell = { height: 46, paddingHorizontal: 12 };
        return (
          <View style={{ gap: 22 }}>
            {kind === "order" ? meaningBig : <ListenButtons word={spoken(v.word)} />}
            {/* Hàng từ đã xếp */}
            <View
              style={{
                minHeight: 70,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                alignItems: "center",
                gap: 6,
                paddingBottom: 10,
                borderBottomWidth: 2,
                borderColor: feedback ? TONES[lineTone].border : C.border,
              }}
            >
              {built.map((i) => (
                <Tile key={i} tone={lineTone} disabled={!!feedback} onPress={() => setBuilt((b) => b.filter((x) => x !== i))} style={cell}>
                  <Text style={tileText(lineTone, 18)}>{step.tiles![i]}</Text>
                </Tile>
              ))}
              {!built.length && <Text style={[styles.muted, { textAlign: "center" }]}>{t("review.orderHint")}</Text>}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
              {step.tiles!.map((w, i) =>
                built.includes(i) ? (
                  <View key={i} style={[cell, { borderRadius: 16, backgroundColor: C.card2 }]}>
                    <Text style={[tileText("idle", 18), { opacity: 0 }]}>{w}</Text>
                  </View>
                ) : (
                  <Tile key={i} disabled={!!feedback} onPress={() => setBuilt((b) => (b.includes(i) ? b : [...b, i]))} style={cell}>
                    <Text style={tileText("idle", 18)}>{w}</Text>
                  </Tile>
                ),
              )}
              {!feedback && built.length > 0 && (
                <Pressable onPress={() => setBuilt((b) => b.slice(0, -1))} hitSlop={8} style={{ width: 44, height: 46, alignItems: "center", justifyContent: "center" }}>
                  <SymbolView name="delete.left" size={22} tintColor={C.muted} />
                </Pressable>
              )}
            </View>
          </View>
        );
      }
      case "flash":
        return (
          <View style={{ alignItems: "center", gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <SpeakButton text={spoken(v.word)} big />
              <View style={{ flexShrink: 1 }}>
                <HeadWord word={v.word} context={v.context}>
                  <Big size={headSize}>{v.word}</Big>
                </HeadWord>
              </View>
            </View>
            {flipped || feedback ? (
              <>
                <Text style={{ color: v.meaning ? C.amber : C.muted, fontSize: 22, fontWeight: "700", textAlign: "center" }}>{v.meaning || t("vocab.noMeaning")}</Text>
                {!!v.context && <Context text={v.context} word={v.word} />}
              </>
            ) : (
              <Text style={styles.muted}>{t("review.tapToFlip")}</Text>
            )}
          </View>
        );
    }
  };

  // ---- Thanh dưới: Kiểm tra / kết quả ----
  const renderBottom = () => {
    if (!step) return null;
    if (feedback) {
      const ok = feedback.ok;
      const tone = TONES[ok ? "right" : "wrong"];
      const praise = t("review.praise").split("|");
      return (
        <View style={{ backgroundColor: ok ? C.okSoft : C.redSoft, borderTopWidth: 1, borderColor: alpha(tone.border, 0.4), padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}>
              <SymbolView name={ok ? "checkmark" : "xmark"} size={18} weight="black" tintColor={tone.fg} />
            </View>
            <Text style={{ flex: 1, color: tone.fg, fontSize: 20, fontWeight: "800" }}>
              {ok ? (feedback.note ?? praise[step.id % praise.length]) : t("review.answer")}
            </Text>
          </View>
          {feedback.combo >= 3 && feedback.combo % 3 === 0 && (
            <Text style={{ color: C.amber, fontWeight: "800" }}>🔥 {t("review.combo", { n: feedback.combo })}</Text>
          )}
          {kind !== "match" && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ flex: 1, color: tone.fg, fontSize: 17, fontWeight: "800" }}>
                <Text onPress={() => lookUp(v.word, v.context || v.word)}>{v.word}</Text>
                {!!v.meaning && <Text style={{ fontWeight: "400" }}> — {v.meaning}</Text>}
              </Text>
              <SpeakButton text={spoken(v.word)} />
            </View>
          )}
          {!ok && !!v.context && kind !== "choose-meaning" && <Context text={v.context} word={v.word} size={14} />}
          <Button title={t("review.continue")} variant={ok ? "primary" : "red"} onPress={next} />
        </View>
      );
    }
    return (
      <View style={{ borderTopWidth: 2, borderColor: C.border, padding: 16, flexDirection: "row", gap: 12 }}>
        {kind === "intro" ? (
          <Button title={t("review.gotIt")} variant="primary" onPress={next} style={{ flex: 1 }} />
        ) : kind === "flash" ? (
          flipped ? (
            <>
              <Button title={t("review.forgot")} variant="red" onPress={() => answer(false)} style={{ flex: 1 }} />
              <Button title={t("review.known")} variant="primary" onPress={() => answer(true)} style={{ flex: 1 }} />
            </>
          ) : (
            <Button title={t("review.flip")} variant="amber" onPress={() => setFlipped(true)} style={{ flex: 1 }} />
          )
        ) : kind === "match" ? (
          <Button title={t("review.skip")} onPress={() => answer(false)} style={{ flex: 1 }} />
        ) : (
          <>
            <Button title={t("review.dontKnow")} onPress={() => answer(false)} style={{ flex: 1 }} />
            <Button title={t("review.check")} variant="primary" onPress={check} disabled={!canCheck} style={{ flex: 1.4 }} />
          </>
        )}
      </View>
    );
  };

  const progress = queue.length ? Math.min(pos + (feedback ? 1 : 0), queue.length) / queue.length : 1;

  const stats = [
    { label: t("review.xp"), value: `⚡ ${xp}`, color: C.amber },
    { label: t("review.accuracy"), value: graded.length ? `${Math.round((firstTry / graded.length) * 100)}%` : "—", color: C.okText },
    { label: t("review.time"), value: `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`, color: C.phrase },
  ];

  return (
    <LookupCtx value={canLook ? lookUp : null}>
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoid style={{ flex: 1, width: "100%", maxWidth: FORM_MAX, alignSelf: "center" }} behavior="padding">
        {/* Thanh trên: thoát · tiến độ · chuỗi đúng · âm thanh */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
          <Pressable onPress={() => onClose(changed || look.changed)} hitSlop={12}>
            <SymbolView name="xmark" size={22} weight="bold" tintColor={C.muted} />
          </Pressable>
          <View style={{ flex: 1, height: 16, borderRadius: 8, backgroundColor: C.card2, overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${progress * 100}%`, borderRadius: 8, backgroundColor: C.accent }}>
              <View style={{ position: "absolute", left: 8, right: 8, top: 3, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)" }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3, minWidth: 40 }}>
            <SymbolView name="flame.fill" size={18} tintColor={combo >= 3 ? C.amber : C.muted} />
            <Text style={{ color: combo >= 3 ? C.amber : C.muted, fontWeight: "800", fontSize: 16 }}>{combo}</Text>
          </View>
          <Pressable onPress={toggleSound} hitSlop={10}>
            <SymbolView name={sound ? "speaker.wave.2.fill" : "speaker.slash.fill"} size={20} tintColor={sound ? C.text : C.muted} />
          </Pressable>
        </View>

        {done ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 18, padding: 24 }}>
            <Mascot size={132} animated bob />
            <View style={{ alignItems: "center", gap: 4 }}>
              <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 28, fontWeight: "800", textAlign: "center" }}>{practice ? t("review.practiceDone") : t("review.finished")}</Text>
              {!practice && streak > 0 && <Text style={{ color: C.amber, fontWeight: "800" }}>🔥 {t("review.streak", { n: streak })}</Text>}
            </View>
            <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
              {stats.map((s) => (
                <View key={s.label} style={{ flex: 1, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 14, overflow: "hidden" }}>
                  <Text
                    style={{ color: C.muted, textAlign: "center", fontSize: 11, fontWeight: "700", paddingTop: 10, letterSpacing: 0.6, textTransform: "uppercase" }}
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                  <Text style={{ color: s.color, textAlign: "center", fontFamily: DISPLAY, fontSize: 24, fontWeight: "800", paddingTop: 2, paddingBottom: 12 }}>{s.value}</Text>
                </View>
              ))}
            </View>
            <Text style={[styles.muted, { textAlign: "center" }]}>{t("review.summary", { ok: firstTry, n: graded.length, best: bestCombo })}</Text>
            {unsaved > 0 && (
              <View style={{ alignSelf: "stretch", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: alpha(C.red, 0.35), backgroundColor: C.redSoft }}>
                <Text style={{ color: C.redText, fontSize: 13, fontWeight: "700", textAlign: "center" }}>{t("review.unsaved", { n: unsaved })}</Text>
              </View>
            )}
            {wrong.length > 0 && (
              <View style={{ alignSelf: "stretch", borderWidth: 1, borderColor: C.border, backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 10 }}>
                <Text style={{ color: C.redText, fontWeight: "800" }}>{t("review.watch")}</Text>
                {wrong.map((g) => (
                  <View key={g.item.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ flex: 1, color: C.text }}>
                      <Text style={{ fontWeight: "800" }}>{g.item.word}</Text>
                      <Text style={{ color: C.muted }}> — {g.item.meaning || t("vocab.noMeaning")}</Text>
                    </Text>
                    {g.stage != null && (
                      <Text style={{ color: masteryMeta(masteryOfItem({ stage: g.stage, mastery: g.mastery }), t).color, fontSize: 12, fontWeight: "700" }}>
                        {masteryMeta(masteryOfItem({ stage: g.stage, mastery: g.mastery }), t).label}
                      </Text>
                    )}
                    <SpeakButton text={spoken(g.item.word)} />
                  </View>
                ))}
              </View>
            )}
            <View style={{ alignSelf: "stretch", gap: 10 }}>
              <Button title={t("review.continue")} variant="primary" onPress={() => onClose(changed || look.changed)} />
              {wrong.length > 0 && <Button title={t("review.practiceWrong")} onPress={() => restart(shuffle(wrong.map((g) => ({ ...g.item, stage: g.stage ?? 1 }))))} />}
            </View>
          </ScrollView>
        ) : (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 16, gap: 20 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, color: C.text, fontSize: 22, fontWeight: "800" }}>{t((sentence && PROMPT_SENTENCE[kind ?? "flash"]) || PROMPT_KEY[kind ?? "flash"])}</Text>
                {step.role === "retry" && <Text style={{ color: C.redText, fontSize: 12, fontWeight: "800" }}>{t("review.retry")}</Text>}
                {step.role === "graded" && kind !== "intro" && (
                  <Text style={{ color: masteryMeta(masteryOfItem(v), t).color, fontSize: 12, fontWeight: "700" }}>{masteryMeta(masteryOfItem(v), t).label}</Text>
                )}
              </View>
              <View style={{ flex: 1, justifyContent: "center", paddingBottom: 12 }}>{renderExercise()}</View>
            </ScrollView>
            {renderBottom()}
          </>
        )}
      </KeyboardAvoid>

      {/* Bảng giải thích từ (giống màn học video): nghĩa theo câu · ví dụ · các nghĩa thường gặp · lưu / bỏ lưu */}
      <WordSheet {...look.sheet} />
    </SafeAreaView>
    </LookupCtx>
  );
}

/**
 * Ôn tập từ vựng → bài tập kiểu Duolingo; nút chính → mục đến hạn + mục mới (không có gì → các mục sắp đến hạn nhất);
 * dòng phụ → chọn từ lưu theo từng ngày. Câu ⭐ chỉ là đánh dấu trong bài học, không ôn ở đây.
 */
export default function ReviewScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const [data, setData] = useState<{ items: Word[]; at: number } | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<Word[] | null>(null);
  const [wordsOpen, setWordsOpen] = useState(false); // thẻ Từ vựng: đã bấm → hiện lựa chọn Tất cả / theo ngày
  const [refreshing, setRefreshing] = useState(false);
  const autoAllStarted = useRef(false);
  const { tablet } = useLayout();
  const items = data?.items ?? null;

  const [prevUid, setPrevUid] = useState(user?.id ?? null);
  if (prevUid !== (user?.id ?? null)) {
    setPrevUid(user?.id ?? null);
    setData(null);
    setError("");
    setPicked(null);
    setWordsOpen(false);
  }
  useEffect(() => {
    autoAllStarted.current = false;
  }, [user?.id]);

  const load = useCallback(async () => {
    try {
      setError("");
      const { vocab } = await api<{ vocab: VocabItem[] }>("/vocab");
      // Câu ⭐ (đánh dấu trong bài học) không ôn tập
      setData({ items: vocab.filter((v) => !isSentence(v)).map((v) => ({ ...v, stage: v.stage ?? 0, dueAt: v.dueAt ?? null })), at: Date.now() });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    if (user) load();
  }, [user, load]);

  useEffect(() => {
    if (mode === "all" && items?.length && !autoAllStarted.current) {
      autoAllStarted.current = true;
      setPicked(items);
    }
  }, [mode, items]);

  const plan = useMemo(() => {
    const all = data?.items ?? [];
    const byDue = (a: Word, b: Word) => (a.dueAt ?? 0) - (b.dueAt ?? 0);
    const due = all.filter((v) => isDue(v, data?.at ?? 0)).sort(byDue);
    const fresh = all.filter((v) => v.stage === 0);
    // Mỗi buổi: tối đa 30 mục đến hạn (quá hạn lâu nhất trước) + 10 mục mới (mới lưu nhất trước)
    const list = [...due.slice(0, 30), ...fresh.slice(0, 10)];
    // Không có gì đến hạn / mới → ôn trước các mục sắp đến hạn nhất (cùng giới hạn; ôn sớm không bị tụt mức)
    const early = [...all].sort(byDue).slice(0, 40);
    return { words: { due: due.length, fresh: fresh.length, total: all.length, list: list.length ? list : early } };
  }, [data]);

  // Từ vựng nhóm theo ngày lưu, mới nhất trước — cùng cách nhóm với tab Từ vựng
  const days = useMemo(() => groupBySaved(data?.items ?? [], t, lang), [data, lang, t]);

  if (items && picked) {
    const onClose = (changed: boolean) => {
      setPicked(null);
      setWordsOpen(false);
      if (changed) load(); // cập nhật mức nhớ / lịch ôn
    };
    return <Session items={picked} pool={items} onClose={onClose} />;
  }

  const mastery = { learning: 0, active: 0, mastered: 0 };
  for (const v of items ?? []) {
    const m = masteryOfItem(v);
    if (m !== "saved") mastery[m]++;
  }
  const w = plan.words;

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: t("review.title"),
          headerShown: true,
          headerRight: () => (
            <Pressable onPress={() => router.push("/stats")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("stats.title")}>
              <SymbolView name="chart.bar.xaxis" size={20} tintColor={C.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", padding: tablet ? 24 : 16, gap: 12, paddingBottom: 60 }}
        refreshControl={
          user ? (
            <RefreshControl
              refreshing={refreshing}
              tintColor={C.accentText}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          ) : undefined
        }
      >
        <ErrorText>{error}</ErrorText>
        {!user ? (
          <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, padding: 18, gap: 12 }}>
            <Text style={styles.muted}>{t("vocab.loginHint")}</Text>
            <Button title={t("login")} variant="primary" onPress={() => router.push("/settings")} />
          </View>
        ) : (
          <>
            {!items && !error && <ActivityIndicator color={C.accentText} style={{ marginTop: 24 }} />}
            {!items && !!error && <Button title={t("retry")} onPress={load} />}
            {items && !items.length && <MascotMessage text={t("vocab.empty")} marginTop={32} />}
          </>
        )}
        {!!user && !!items?.length && (
          <>
            {/* Từ vựng: nút chính → ôn ngay các mục cần ôn; dòng phụ → chọn từ lưu theo từng ngày */}
            {w.total > 0 && (
              <TaskCard
                icon="text.book.closed.fill"
                title={t("review.wordsCard")}
                info={w.due + w.fresh ? t("review.dueInfo", { due: w.due, fresh: w.fresh }) : t("review.wordsNone", { n: w.list.length })}
              >
                <Cta title={t("review.startWords", { n: w.list.length })} icon="play.fill" onPress={() => setPicked(w.list)} />
                <Pressable
                  onPress={() => setWordsOpen((o) => !o)}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={({ pressed }) => ({ minHeight: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, opacity: pressed ? 0.5 : 1 })}
                >
                  <SymbolView name="calendar" size={14} tintColor={C.muted} />
                  <Text style={{ color: C.muted, fontSize: 15, fontWeight: "600" }}>{t("review.byDay")}</Text>
                  <SymbolView name={wordsOpen ? "chevron.up" : "chevron.down"} size={12} tintColor={C.muted} />
                </Pressable>
                {wordsOpen && (
                  <View style={{ gap: 8 }}>
                    {days.map((d) => (
                      <ChoiceRow
                        key={d.key}
                        icon="calendar"
                        title={d.title}
                        info={t("review.dayCount", { n: d.data.length })}
                        onPress={() => setPicked(d.data)}
                      />
                    ))}
                  </View>
                )}
              </TaskCard>
            )}

            {/* Mức thành thạo — chạm để xem thống kê */}
            <Pressable
              onPress={() => router.push("/stats")}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}
            >
              {(["learning", "active", "mastered"] as const).map((m) => (
                <View key={m} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: masteryMeta(m, t).color }} />
                  <Text style={{ color: C.muted, fontSize: 13 }}>
                    {masteryMeta(m, t).label} <Text style={{ color: C.text, fontWeight: "700" }}>{mastery[m]}</Text>
                  </Text>
                </View>
              ))}
              <View style={{ flex: 1 }} />
              <SymbolView name="chevron.right" size={12} tintColor={C.muted} />
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** 1 lựa chọn ôn từ vựng (Tất cả / 1 ngày): icon · tên · số từ · › */
function ChoiceRow({ icon, title, info, onPress }: { icon: SFSymbol; title: string; info: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: C.card2,
        borderWidth: 1,
        borderColor: C.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <SymbolView name={icon} size={16} tintColor={C.accentText} />
      <Text style={{ flex: 1, color: C.text, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
        {title}
      </Text>
      <Text style={{ color: C.muted, fontSize: 14 }}>{info}</Text>
      <SymbolView name="chevron.right" size={12} tintColor={C.muted} />
    </Pressable>
  );
}

/** Thẻ nhiệm vụ hôm nay: icon · tên · tình trạng · nút hành động */
function TaskCard({ icon, title, info, children }: { icon: SFSymbol; title: string; info: string; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, padding: 16, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: alpha(C.accent, 0.15), alignItems: "center", justifyContent: "center" }}>
          <SymbolView name={icon} size={18} tintColor={C.accentText} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: "700" }}>{title}</Text>
          <Text style={{ color: C.muted, fontSize: 14 }}>{info}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}
