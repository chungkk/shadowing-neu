import { router } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LessonMatchList } from "./LessonMatchList";
import { Dots, LiveWord, MicPulse } from "./LiveSpeech";
import { Text } from "./Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { locatePhrase } from "@shared/phrase-match";
import { api, type VocabExample, type WordDetail, type WordInfo } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { usePronounce, type PronounceResult } from "@/lib/usePronounce";
import { C, alpha, themed } from "@/lib/theme";
import { liveMatch } from "@/lib/speech-check";
import { useLessonSearch } from "@/lib/useLessonSearch";

const MAX_CACHE = 200;
const FIRST_SENSES = 2; // số nghĩa hiện ngay, còn lại sau nút "Xem thêm" (chỉ dư 1 thì hiện luôn)
const meanings = new Map<string, WordInfo>();
const details = new Map<string, WordDetail>();
const inflightMeanings = new Map<string, Promise<WordInfo>>();
const inflightDetails = new Map<string, Promise<WordDetail>>();

function cacheSet<T>(cache: Map<string, T>, key: string, value: T) {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}

type Load<T> = { key: string; attempt: number; data?: T; error?: string } | null;

const isMeaning = (x: unknown): x is WordInfo => typeof (x as WordInfo)?.meaning === "string";
const isDetail = (x: unknown): x is WordDetail =>
  Array.isArray((x as WordDetail)?.examples) && typeof (x as WordDetail).explanation === "string";

function useWordApi<T>(
  cache: Map<string, T>,
  inflight: Map<string, Promise<T>>,
  key: string,
  enabled: boolean,
  body: object,
  attempt: number,
  valid: (x: unknown) => x is T,
  invalidMsg: string,
): { data?: T; error?: string } {
  const [res, setRes] = useState<Load<T>>(null);
  const reqKey = `${key}|${enabled ? 1 : 0}|${attempt}`;
  const [prevReq, setPrevReq] = useState(reqKey);
  if (prevReq !== reqKey) {
    setPrevReq(reqKey);
    if (res?.error) setRes(null);
  }
  useEffect(() => {
    if (!enabled || cache.has(key)) return;
    let alive = true;
    let job = inflight.get(key);
    if (!job) {
      job = api<unknown>("/word", { method: "POST", body })
        .then((data) => {
          if (!valid(data)) throw new Error(invalidMsg);
          cacheSet(cache, key, data);
          return data;
        })
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, job);
    }
    job
      .then((data) => alive && setRes({ key, attempt, data }))
      .catch((e: Error) => alive && setRes({ key, attempt, error: e.message }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cache, inflight, key, enabled, attempt]);
  const data = cache.get(key) ?? (res?.key === key ? res.data : undefined);
  return { data, error: enabled && !data && res?.key === key && res.attempt === attempt ? res.error : undefined };
}

/**
 * Bảng trượt lên khi chạm vào một từ:
 * - Đầu bảng: từ, IPA · từ loại, nghĩa trong câu; dấu trang = lưu / bỏ lưu vào sổ từ; hai nút Nghe và Phát âm (đọc thử, máy chấm)
 * - Tab Giải thích (mặc định) / Ví dụ (kèm ví dụ đã lưu từ bài khác) / Bài học (các bài có từ này)
 * Bật autoSave (cài đặt "Tự lưu từ đã tra") → có nghĩa là tự lưu.
 */
export function WordSheet({
  word,
  context,
  marks,
  initialMeaning,
  extraExamples,
  lessonId,
  saved,
  autoSave,
  onSave,
  onRemove,
  onClose,
}: {
  word: string | null;
  context: string;
  marks?: string[];
  initialMeaning?: string;
  extraExamples?: VocabExample[];
  lessonId?: number; // bài đang mở → tab Bài học không gợi ý lại chính nó
  saved: boolean;
  autoSave?: boolean; // cài đặt cá nhân "Tự lưu từ đã tra" (theo tài khoản)
  onSave: (meaning: string, silent?: boolean) => Promise<boolean | void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height, tablet } = useLayout();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"explain" | "examples" | "lessons">("explain");
  const [allSenses, setAllSenses] = useState(false);
  const pron = usePronounce(word);

  const [shown, setShown] = useState({ word: word ?? "", context, marks, initialMeaning, extraExamples });
  const keyChanged = !!word && (word !== shown.word || context !== shown.context);
  if (
    word &&
    (keyChanged || initialMeaning !== shown.initialMeaning || extraExamples !== shown.extraExamples || marks !== shown.marks)
  ) {
    setShown({ word, context, marks, initialMeaning, extraExamples });
    if (keyChanged) {
      setTab("explain");
      setAllSenses(false);
    }
  }

  const key = `${lang}|${word}|${context}`;
  const enabled = !!word && !!user;
  const meaning = useWordApi(
    meanings,
    inflightMeanings,
    key,
    enabled && !initialMeaning,
    { word, context, lang },
    attempt,
    isMeaning,
    t("word.unavailable"),
  );
  const detail = useWordApi(
    details,
    inflightDetails,
    key,
    enabled,
    { word, context, lang, detail: true },
    attempt,
    isDetail,
    t("word.unavailable"),
  );

  // Chờ dạng từ điển của AI rồi mới tìm ("tauchen … auf" → auftauchen); AI lỗi thì tìm theo chính từ đã chạm
  const inLessons = useLessonSearch(enabled && word && (detail.data || detail.error) ? word : "", {
    lemma: detail.data?.lemma,
    not: lessonId,
    attempt,
  });

  const resolvedMeaning = initialMeaning || meaning.data?.meaning || "";

  // Tự lưu từ vừa tra khi đã có nghĩa (nếu bật autoSave); đã lưu mà mở ở câu khác → lặng lẽ thêm câu ví dụ
  const autoSavedRef = useRef<string>("");
  const dismissedRef = useRef<string>(""); // bấm "Bỏ lưu" → không tự lưu lại trong lần mở này
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  });
  useEffect(() => {
    if (!word || !user || !autoSave || !resolvedMeaning) return;
    const k = `${word.toLowerCase()}|${context}`;
    if (dismissedRef.current === k || autoSavedRef.current === k) return;
    if (saved && !context) return;
    autoSavedRef.current = k;
    void Promise.resolve(onSaveRef.current(resolvedMeaning, true)).then((ok) => {
      if (ok === false && autoSavedRef.current === k) autoSavedRef.current = ""; // lỗi mạng… → lần sau thử lại
    });
  }, [word, context, user, autoSave, saved, resolvedMeaning]);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [key, tab]);

  const closingRef = useRef(false);
  const [slide] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (word) {
      closingRef.current = false;
      Animated.spring(slide, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 220 }).start();
    }
  }, [word, slide]);

  const speakSeq = useRef(0);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const speak = async (text: string, slow = false) => {
    const seq = ++speakSeq.current;
    setSpeaking(text);
    await pron.cancel(); // đang thu thì nhả micro trước, không thì tiếng phát ra bị nuốt
    if (speakSeq.current !== seq) return;
    void speakGerman(text, {
      slow,
      onEnd: () => {
        if (speakSeq.current === seq) setSpeaking(null);
      },
    });
  };

  useEffect(() => {
    if (!word) return;
    let alive = true;
    const seq = ++speakSeq.current;
    setSpeaking(word); // eslint-disable-line react-hooks/set-state-in-effect
    void speakGerman(word, {
      onEnd: () => {
        if (alive && speakSeq.current === seq) setSpeaking(null);
      },
    });
    return () => {
      alive = false;
      void stopSpeaking();
    };
  }, [word]);

  const close = (afterClose?: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    speakSeq.current++;
    setSpeaking(null);
    void pron.cancel();
    void stopSpeaking();
    Animated.timing(slide, { toValue: 1, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      closingRef.current = false;
      if (!finished) return;
      onClose();
      afterClose?.();
    });
  };

  const pronounce = () => {
    if (pron.phase !== "idle") return pron.stop();
    speakSeq.current++;
    setSpeaking(null);
    void pron.start();
  };

  const save = async () => {
    setSaving(true);
    try {
      if (saved && word) {
        dismissedRef.current = `${word.toLowerCase()}|${context}`;
        await onRemove();
      } else {
        dismissedRef.current = "";
        await onSave(resolvedMeaning, false);
      }
    } finally {
      setSaving(false);
    }
  };

  const retry = () => setAttempt((a) => a + 1);
  // Ngữ pháp chỉ ghi lại dạng gốc ("Grundform: elektrisch") thì bỏ, đã có dòng Dạng gốc
  const grammar = /^\s*(Grundform|Infinitiv)\s*:\s*[\p{L}-]+\.?\s*$/iu.test(detail.data?.grammar ?? "") ? "" : detail.data?.grammar;
  const senses = detail.data?.senses ?? [];
  const shownSenses = allSenses || senses.length <= FIRST_SENSES + 1 ? senses : senses.slice(0, FIRST_SENSES);
  const exampleCount =
    (shown.context ? 1 : 0) + (shown.extraExamples?.length ?? 0) + (detail.data?.examples.length ?? 0);

  return (
    <Modal
      visible={!!word}
      transparent
      animationType="fade"
      onRequestClose={() => close()}
      supportedOrientations={["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }]} onPress={() => close()} accessibilityLabel={t("close")} />
        <Animated.View
          style={{
            width: "100%",
            maxWidth: 640,
            alignSelf: "center",
            maxHeight: height * (tablet ? 0.78 : 0.84),
            marginBottom: tablet ? Math.max(insets.bottom, 24) : 0,
            backgroundColor: C.card,
            borderRadius: tablet ? 28 : 0,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderWidth: tablet ? 1 : 0,
            borderTopWidth: 1,
            borderColor: C.border,
            paddingBottom: tablet ? 20 : Math.max(insets.bottom, 16) + 4,
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }],
          }}
        >
          <View style={{ alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: C.border, marginTop: 8 }} />

          {/* Đầu bảng: từ · nghĩa · lưu, đóng */}
          <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={{ flex: 1, color: C.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.4 }} numberOfLines={1} adjustsFontSizeToFit>
                {shown.word}
              </Text>
              {!!user && (
                <IconButton
                  icon={saved ? "bookmark.fill" : "bookmark"}
                  color={saved ? C.accentText : C.text}
                  busy={saving}
                  selected={saved}
                  label={saved ? t("word.unsave") : t("word.saveToVocab")}
                  onPress={save}
                />
              )}
              <IconButton icon="xmark" color={C.muted} label={t("close")} onPress={() => close()} />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, gap: 4 }}>
                {!!(detail.data?.ipa || detail.data?.pos) && (
                  <Text style={{ color: C.muted, fontSize: 14 }}>{[detail.data.ipa, detail.data.pos].filter(Boolean).join("  ·  ")}</Text>
                )}
                {user &&
                  (resolvedMeaning ? (
                    <Text style={{ color: C.text, fontSize: 17, fontWeight: "600", lineHeight: 24 }} selectable>
                      {resolvedMeaning}
                    </Text>
                  ) : meaning.error ? (
                    <ErrorRow text={meaning.error} onRetry={retry} retryLabel={t("retry")} />
                  ) : (
                    <Skeleton widths={["55%"]} height={18} />
                  ))}
              </View>
              <RoundButton
                icon={speaking === shown.word ? "speaker.wave.3.fill" : "speaker.wave.2.fill"}
                label={t("word.listen")}
                active={speaking === shown.word}
                onPress={() => void speak(shown.word)}
                onLongPress={() => void speak(shown.word, true)}
              />
              <RoundButton
                icon={pron.phase === "listening" ? "stop.fill" : "mic.fill"}
                label={t(pron.phase === "listening" ? "word.sayStop" : "word.sayA11y")}
                recording={pron.phase === "listening"}
                busy={pron.phase === "starting" || pron.phase === "checking"}
                onPress={pronounce}
              />
            </View>
            {(pron.phase !== "idle" || pron.result) && (
              <PronounceLine target={shown.word} live={pron.live} listening={pron.phase === "listening"} result={pron.result} level={pron.level} onGetPack={pron.offerPack ? pron.getPack : undefined} />
            )}
          </View>

          {!user ? (
            <GuestCta
              title={t("word.loginTitle")}
              body={t("word.loginBody")}
              action={t("loginOrRegister")}
              onPress={() => close(() => router.push("/login"))}
            />
          ) : (
            <>
              {/* Tab Giải thích (mặc định) · Ví dụ */}
              <View style={{ flexDirection: "row", gap: 22, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: C.line }}>
                {(
                  [
                    ["explain", t("word.tabExplain")],
                    ["examples", exampleCount > 0 ? `${t("word.tabExamples")} (${exampleCount})` : t("word.tabExamples")],
                    ["lessons", inLessons.data ? `${t("word.tabLessons")} (${inLessons.data.lessons})` : t("word.tabLessons")],
                  ] as const
                ).map(([k, label]) => (
                  <Pressable
                    key={k}
                    onPress={() => setTab(k)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: tab === k }}
                    style={{
                      paddingVertical: 11,
                      borderBottomWidth: 2,
                      borderBottomColor: tab === k ? C.accent : "transparent",
                      marginBottom: -1,
                    }}
                  >
                    <Text style={{ color: tab === k ? C.text : C.muted, fontWeight: "700", fontSize: 15 }}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              <ScrollView ref={scrollRef} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16, gap: 16 }}>
                {tab === "examples" ? (
                  <>
                    {!!shown.context && (
                      <ExampleRow
                        label={t("word.inVideo")}
                        de={markWord(shown.context, shown.word, shown.marks)}
                        playing={speaking === shown.context}
                        onPress={() => void speak(shown.context)}
                        onLongPress={() => void speak(shown.context, true)}
                      />
                    )}
                    {!!shown.extraExamples?.length && (
                      <View style={{ gap: 10 }}>
                        <Text style={{ ...sectionLabel }}>{t("word.extraExamples")}</Text>
                        {shown.extraExamples.map((ex) => {
                          const srcMatch = ex.sourceUrl?.match(/^\/lesson\/([\w-]+)$/);
                          return (
                            <ExampleRow
                              key={ex.id}
                              label={ex.sourceTitle || (srcMatch ? t("vocab.openLesson") : undefined)}
                              de={markWord(ex.context, shown.word)}
                              playing={speaking === ex.context}
                              onPress={() => void speak(ex.context)}
                              onLongPress={() => void speak(ex.context, true)}
                              onOpenSource={
                                srcMatch
                                  ? () => close(() => router.push(`/lesson/${srcMatch[1]}`))
                                  : undefined
                              }
                            />
                          );
                        })}
                      </View>
                    )}
                    {detail.data ? (
                      detail.data.examples.map((ex, i) => (
                        <ExampleRow
                          key={i}
                          de={ex.de}
                          tr={ex.tr}
                          playing={speaking === plain(ex.de)}
                          onPress={() => void speak(plain(ex.de))}
                          onLongPress={() => void speak(plain(ex.de), true)}
                        />
                      ))
                    ) : detail.error ? (
                      <ErrorRow text={detail.error} onRetry={retry} retryLabel={t("retry")} />
                    ) : (
                      <Skeleton widths={["90%", "60%", "80%", "50%"]} height={14} />
                    )}
                  </>
                ) : tab === "lessons" ? (
                  inLessons.data ? (
                    inLessons.data.items.length ? (
                      <LessonMatchList key={key} matches={inLessons.data} first={6} open={close} />
                    ) : (
                      <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22, textAlign: "center", paddingVertical: 16 }}>
                        {t("word.lessonsNone", { word: inLessons.data.word })}
                      </Text>
                    )
                  ) : inLessons.error ? (
                    <ErrorRow text={inLessons.error} onRetry={retry} retryLabel={t("retry")} />
                  ) : (
                    <Skeleton widths={["90%", "60%", "80%", "50%"]} height={14} />
                  )
                ) : detail.data ? (
                  <>
                    <View style={{ gap: 8 }}>
                      {!!detail.data.lemma.trim() && detail.data.lemma.toLowerCase() !== shown.word.toLowerCase() && (
                        <Pressable
                          onPress={() => void speak(detail.data!.lemma)}
                          onLongPress={() => void speak(detail.data!.lemma, true)}
                          accessibilityRole="button"
                          hitSlop={8}
                          style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" }}
                        >
                          <Text style={{ color: C.muted, fontSize: 15 }}>
                            {t("word.lemma")}: <Text style={{ color: C.text, fontWeight: "700" }}>{detail.data.lemma}</Text>
                          </Text>
                          <SymbolView name={speaking === detail.data.lemma ? "speaker.wave.3.fill" : "speaker.wave.2.fill"} size={13} tintColor={C.accentText} />
                        </Pressable>
                      )}
                      {!!detail.data.explanation && <Rich text={detail.data.explanation} style={{ color: C.text, fontSize: 15, lineHeight: 23 }} />}
                      {!!grammar && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 21 }}>{grammar}</Text>}
                    </View>

                    {!!senses.length && (
                      <Section title={t(senses.length > 1 ? "word.senses" : "word.sense")}>
                        {shownSenses.map((s, i) => (
                          <Pressable
                            key={i}
                            onPress={() => void speak(plain(s.de))}
                            onLongPress={() => void speak(plain(s.de), true)}
                            accessibilityRole="button"
                            style={({ pressed }) => ({ flexDirection: "row", gap: 10, paddingVertical: 4, opacity: pressed ? 0.6 : 1 })}
                          >
                            {senses.length > 1 && <Text style={{ width: 16, color: C.muted, fontSize: 16, lineHeight: 23, fontWeight: "700" }}>{i + 1}</Text>}
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={{ color: C.text, fontSize: 16, lineHeight: 23, fontWeight: "700" }}>
                                {s.meaning}
                                {s.current && !!shown.context && senses.length > 1 && (
                                  <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "700" }}>{`   ${t("word.inThisSentence")}`}</Text>
                                )}
                              </Text>
                              {!!s.use && plain(s.use) !== plain(s.de) && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{plain(s.use)}</Text>}
                              <Rich text={s.de} style={{ color: C.text, fontSize: 15, lineHeight: 22, marginTop: 2 }} />
                              {!!s.tr && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{s.tr}</Text>}
                            </View>
                            <SymbolView
                              name={speaking === plain(s.de) ? "speaker.wave.3.fill" : "speaker.wave.2"}
                              size={15}
                              tintColor={C.accentText}
                              style={{ marginTop: 4 }}
                            />
                          </Pressable>
                        ))}
                        {shownSenses.length < senses.length && (
                          <Pressable onPress={() => setAllSenses(true)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start", paddingVertical: 4, paddingLeft: 26 }}>
                            <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("word.moreSenses", { n: senses.length - shownSenses.length })}</Text>
                          </Pressable>
                        )}
                      </Section>
                    )}

                    {!!detail.data.synonyms?.length && (
                      <Section title={t("word.synonyms")}>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                          {detail.data.synonyms.map((syn, i) => (
                            <Pressable
                              key={i}
                              onPress={() => void speak(syn.word)}
                              onLongPress={() => void speak(syn.word, true)}
                              accessibilityRole="button"
                              style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: speaking === syn.word ? C.accentSoft : C.card2 }}
                            >
                              <Text style={{ color: C.text, fontSize: 14, fontWeight: "700" }}>
                                {syn.word}
                                {!!syn.note && <Text style={{ color: C.muted, fontWeight: "500" }}> ({syn.note})</Text>}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </Section>
                    )}

                    {!!detail.data.forms?.length && (
                      <Section title={t("word.forms")}>
                        {detail.data.forms.map((f, i) => (
                          <Text key={i} style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
                            <Text style={{ fontWeight: "700" }}>{f.form}</Text>
                            {!!f.note && <Text style={{ color: C.muted }}>: {f.note}</Text>}
                          </Text>
                        ))}
                      </Section>
                    )}

                    {(!!detail.data.tip || !!detail.data.cues?.length) && (
                      <Section title={t("word.tip")}>
                        {!!detail.data.tip && <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>{detail.data.tip}</Text>}
                        {detail.data.cues?.map((c, i) => (
                          <Text key={i} style={{ color: C.text, fontSize: 15, lineHeight: 22 }}>
                            <Text style={{ fontWeight: "700" }}>{c.cue}</Text>
                            <Text style={{ color: C.muted }}>: {c.meaning}</Text>
                          </Text>
                        ))}
                      </Section>
                    )}

                    {!!detail.data.idiom && (
                      <Section title={t("word.idiom")}>
                        <ExampleRow
                          de={detail.data.idiom.de}
                          tr={detail.data.idiom.note}
                          playing={speaking === detail.data.idiom.de}
                          onPress={() => void speak(detail.data!.idiom!.de)}
                          onLongPress={() => void speak(detail.data!.idiom!.de, true)}
                        />
                      </Section>
                    )}
                  </>
                ) : detail.error ? (
                  <ErrorRow text={detail.error} onRetry={retry} retryLabel={t("retry")} />
                ) : (
                  <Skeleton widths={["40%", "95%", "85%", "70%"]} height={14} />
                )}
              </ScrollView>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const plain = (s: string) => s.replace(/\*\*/g, "");

function markWord(sentence: string, word: string, parts?: string[]) {
  const ranges = parts && locatePhrase(sentence, parts);
  if (ranges) {
    let out = sentence;
    for (const [s, e] of [...ranges].sort((a, b) => b[0] - a[0])) out = `${out.slice(0, s)}**${out.slice(s, e)}**${out.slice(e)}`;
    return out;
  }
  const i = sentence.toLowerCase().indexOf(word.toLowerCase());
  return i < 0 ? sentence : `${sentence.slice(0, i)}**${sentence.slice(i, i + word.length)}**${sentence.slice(i + word.length)}`;
}

const sectionLabel = themed(() => ({ color: C.muted, fontSize: 12, fontWeight: "700" as const }));

function Rich({ text, style }: { text: string; style: object }) {
  return (
    <Text style={style}>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
        i % 2 ? (
          <Text key={i} style={{ color: C.amber, fontWeight: "800" }}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

function ExampleRow({
  label,
  de,
  tr,
  playing,
  onPress,
  onLongPress,
  onOpenSource,
}: {
  label?: string;
  de: string;
  tr?: string;
  playing: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onOpenSource?: () => void;
}) {
  return (
    <View style={{ gap: 3 }}>
      <Pressable onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => ({ flexDirection: "row", gap: 10, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ paddingTop: label ? 22 : 4 }}>
          <SymbolView name={playing ? "speaker.wave.2.fill" : "play.fill"} size={12} tintColor={C.accentText} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          {(!!label || !!onOpenSource) && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ color: C.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1, flex: 1 }} numberOfLines={1}>
                {label}
              </Text>
              {onOpenSource && (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenSource();
                  }}
                  hitSlop={8}
                >
                  <SymbolView name="arrow.up.right.square" size={12} tintColor={C.accentText} />
                </Pressable>
              )}
            </View>
          )}
          <Rich text={de} style={{ color: C.text, fontSize: 16, fontWeight: "600", lineHeight: 22 }} />
          {!!tr && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{tr}</Text>}
        </View>
      </Pressable>
    </View>
  );
}

/** Nhóm nội dung trong tab Giải thích: ngăn nhau bằng một đường kẻ mảnh, không đóng khung */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line }}>
      <Text style={{ ...sectionLabel }}>{title}</Text>
      {children}
    </View>
  );
}

function IconButton({
  icon,
  color,
  label,
  busy,
  selected,
  onPress,
}: {
  icon: SFSymbol;
  color: string;
  label: string;
  busy?: boolean;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, busy }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? C.card2 : "transparent" })}
    >
      {busy ? <ActivityIndicator size="small" color={C.muted} /> : <SymbolView name={icon} size={18} tintColor={color} weight="semibold" />}
    </Pressable>
  );
}

/** Nút tròn Nghe / Phát âm; đang thu thì đỏ */
function RoundButton({
  icon,
  label,
  active,
  recording,
  busy,
  onPress,
  onLongPress,
}: {
  icon: SFSymbol;
  label: string;
  active?: boolean;
  recording?: boolean;
  busy?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: recording ? C.redSoft : active ? C.accentSoft : C.card2,
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      {busy ? <ActivityIndicator size="small" color={C.muted} /> : <SymbolView name={icon} size={18} tintColor={recording ? C.redText : C.accentText} />}
    </Pressable>
  );
}

/**
 * Dòng đọc thử (kiểu Google Dịch): đang nói thì chữ máy nghe được hiện ngay từng từ, từ khớp tô xanh;
 * nói xong chữ giữ nguyên chỗ, đổi màu theo kết quả.
 */
function PronounceLine({
  target,
  live,
  listening,
  result,
  level,
  onGetPack,
}: {
  target: string;
  live: string;
  listening: boolean;
  result: PronounceResult | null;
  level: Animated.Value;
  onGetPack?: () => void; // Android chưa có gói tiếng Đức
}) {
  const { t } = useI18n();
  const row = { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 30 } as const;
  if (!result)
    return (
      <View style={row}>
        <MicPulse level={level} />
        {live ? (
          <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 5 }}>
            {liveMatch(target, live).words.map((w, i) => (
              <LiveWord key={i} word={w.word} ok={w.ok} size={18} />
            ))}
            {listening && <Dots />}
          </View>
        ) : (
          <Text style={{ flex: 1, color: C.muted, fontSize: 15 }}>{t("word.sayListening")}</Text>
        )}
      </View>
    );
  const { verdict } = result;
  const [icon, color, text] = {
    right: ["checkmark.circle.fill", C.okText, t("word.sayRight")] as const,
    near: ["exclamationmark.circle.fill", C.amber, t("word.sayNear")] as const,
    wrong: ["xmark.circle.fill", C.redText, t("word.sayWrong")] as const,
    none: ["mic.slash.fill", C.muted, t("word.sayNone")] as const,
    error: ["wifi.exclamationmark", C.muted, t("word.sayError")] as const,
    unavailable: ["mic.slash.fill", C.muted, t("word.sayUnavailable")] as const,
    needPack: ["wifi.exclamationmark", C.muted, t("word.sayNeedPack")] as const,
  }[verdict];
  return (
    <View>
      <View accessible accessibilityLiveRegion="polite" style={row}>
        <SymbolView name={icon} size={18} tintColor={color} />
        <Text style={{ flex: 1, color: C.muted, fontSize: 15, lineHeight: 26 }}>
          {"heard" in result && <Text style={{ color, fontSize: 18, fontWeight: "700" }}>{result.heard}  </Text>}
          {text}
        </Text>
      </View>
      {onGetPack && (
        <Pressable accessibilityRole="button" onPress={onGetPack} hitSlop={8} style={{ alignSelf: "flex-start", paddingVertical: 6 }}>
          <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "700" }}>{t("word.sayGetPack")}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Skeleton({ widths, height }: { widths: `${number}%`[]; height: number }) {
  return (
    <View style={{ gap: 8, paddingVertical: 2 }}>
      {widths.map((w, i) => (
        <View key={i} style={{ height, width: w, borderRadius: 6, backgroundColor: alpha(C.inkLine, 0.08) }} />
      ))}
    </View>
  );
}

function ErrorRow({ text, onRetry, retryLabel }: { text: string; onRetry: () => void; retryLabel: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Text style={{ flex: 1, color: C.redText }}>{text}</Text>
      <Pressable onPress={onRetry} hitSlop={8}>
        <Text style={{ color: C.accentText, fontWeight: "800" }}>{retryLabel}</Text>
      </Pressable>
    </View>
  );
}

function GuestCta({ title, body, action, onPress }: { title: string; body: string; action: string; onPress: () => void }) {
  return (
    <View style={{ margin: 20, gap: 12, padding: 16, borderRadius: 18, backgroundColor: C.card2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <SymbolView name="lock.fill" size={14} tintColor={C.amber} />
        <Text style={{ color: C.text, fontWeight: "800", fontSize: 16 }}>{title}</Text>
      </View>
      <Text style={{ color: C.muted, lineHeight: 20 }}>{body}</Text>
      <Pressable onPress={onPress} style={{ alignSelf: "flex-start", backgroundColor: C.buttonBg, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
        <Text style={{ color: C.onAccent, fontWeight: "800" }}>{action}</Text>
      </Pressable>
    </View>
  );
}
