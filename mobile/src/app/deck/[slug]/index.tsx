import { Image } from "expo-image";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { DeckCover } from "@/components/DeckCover";
import { MODES, ModeBar, StudySession, type Mode } from "@/components/DeckStudy";
import { Button, ErrorText, LevelBadge, styles } from "@/components/ui";
import { api, deckCover, type Deck, type DeckTopic, type DeckWord } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { reportDayStreak } from "@/lib/points";
import { notice, showError } from "@/lib/dialogs";
import { C, themed } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { speakGerman, stopSpeaking } from "@/lib/speak";

/** Màu mạo từ theo giống — như sổ từ: der xanh dương · die đỏ · das xanh lá */
const GENDER = themed((): Record<string, string> => ({
  der: C.phrase,
  die: C.redText,
  das: C.okText,
}));
const STUDY_MODE_KEY = "deck-study-mode";
/** Chế độ học chọn lần trước (mặc định Thẻ lật, lưu vào máy) */
let lastMode: Mode = "flash";

/** Thêm nhiều hơn chừng này từ 1 lần → hỏi lại (sổ đầy từ mới, lịch ôn dồn dập) */
const CONFIRM_OVER = 100;
const hasArticle = (g: DeckWord["gender"]): g is "der" | "die" | "das" => g === "der" || g === "die" || g === "das";

function WordRow({
  w,
  first,
  last,
  speaking,
  busy,
  canAdd,
  onSpeak,
  onAdd,
}: {
  w: DeckWord;
  first: boolean;
  last: boolean;
  speaking: boolean;
  busy: boolean;
  canAdd: boolean;
  onSpeak: () => void;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  return (
    <View
      style={{
        backgroundColor: C.card,
        borderTopLeftRadius: first ? 14 : 0,
        borderTopRightRadius: first ? 14 : 0,
        borderBottomLeftRadius: last ? 14 : 0,
        borderBottomRightRadius: last ? 14 : 0,
      }}
    >
      {!first && <View style={{ height: 1, backgroundColor: C.border, marginLeft: 66 }} />}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingLeft: 10,
          paddingRight: 4,
          paddingVertical: 10,
        }}
      >
        {/* Hình minh hoạ (emoji 3D) */}
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", marginRight: 8 }}>
          {!!w.image && <Image source={{ uri: deckCover(w.image) }} style={{ width: 32, height: 32 }} contentFit="contain" />}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: "600" }}>
            {hasArticle(w.gender) && <Text style={{ color: GENDER[w.gender] }}>{w.gender} </Text>}
            {w.word}
            {!!w.plural && w.plural !== w.word && <Text style={{ color: C.muted, fontSize: 14, fontWeight: "500" }}>{`  · die ${w.plural}`}</Text>}
          </Text>
          <Text style={{ color: C.muted, fontSize: 14 }}>{w.meaning}</Text>
          {!!w.example && (
            <Text
              style={{
                color: C.muted,
                fontSize: 13,
                fontStyle: "italic",
                opacity: 0.8,
              }}
            >
              {w.example}
            </Text>
          )}
        </View>
        <Pressable onPress={onSpeak} hitSlop={6} style={{ padding: 10 }} accessibilityLabel={t("vocab.listen")}>
          <SymbolView name={speaking ? "stop.fill" : "speaker.wave.2"} size={17} tintColor={speaking ? C.accentText : C.muted} />
        </Pressable>
        {canAdd && (
          <Pressable
            onPress={onAdd}
            disabled={w.saved || busy}
            hitSlop={6}
            style={{ padding: 10 }}
            accessibilityRole="button"
            accessibilityLabel={w.saved ? t("decks.inNotebook") : t("decks.addWord")}
          >
            {busy ? (
              <ActivityIndicator size="small" color={C.accentText} />
            ) : (
              <SymbolView name={w.saved ? "checkmark.circle.fill" : "plus.circle"} size={22} tintColor={w.saved ? C.okText : C.text} />
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** 1 chủ đề trong bộ: biểu tượng · tên · số từ · phần đã đưa vào sổ */
function TopicRow({ topic, first, last, onPress }: { topic: DeckTopic; first: boolean; last: boolean; onPress: () => void }) {
  const { t } = useI18n();
  const done = topic.learned >= topic.wordCount;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        backgroundColor: pressed ? C.card2 : C.card,
        borderTopLeftRadius: first ? 14 : 0,
        borderTopRightRadius: first ? 14 : 0,
        borderBottomLeftRadius: last ? 14 : 0,
        borderBottomRightRadius: last ? 14 : 0,
      })}
    >
      {!first && <View style={{ height: 1, backgroundColor: C.border, marginLeft: 70 }} />}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: C.card2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 22 }}>{topic.icon}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
            {topic.title}
          </Text>
          <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }}>
            {t("decks.words", { n: topic.wordCount })}
            {topic.learned > 0 && (
              <Text style={{ color: done ? C.okText : C.amber }}>
                {done ? "  ✓" : `  ·  ${t("decks.progress", { s: topic.learned, n: topic.wordCount })}`}
              </Text>
            )}
          </Text>
          {topic.learned > 0 && !done && (
            <View style={{ height: 3, borderRadius: 2, backgroundColor: C.card2 }}>
              <View
                style={{
                  width: `${(topic.learned * 100) / topic.wordCount}%`,
                  height: "100%",
                  borderRadius: 2,
                  backgroundColor: C.gold,
                }}
              />
            </View>
          )}
        </View>
        <SymbolView name="chevron.right" size={14} tintColor={C.muted} />
      </View>
    </Pressable>
  );
}

/** Trang bộ từ (/deck/<slug>): bộ chia chủ đề → danh sách chủ đề; trang chủ đề (/deck/<slug>/<topic>) / bộ không chia → các từ */
export default function DeckScreen() {
  const { slug, topic } = useLocalSearchParams<{
    slug: string;
    topic?: string;
  }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const { tablet } = useLayout();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState<string | null>(null); // khoá mục đang đọc
  const [busy, setBusy] = useState<Set<string> | "all">(new Set()); // mục đang thêm · "all" = đang thêm cả bộ
  const [mode, setModeState] = useState<Mode>(lastMode);
  const scopeKey = `${slug}|${topic ?? ""}`;
  const [curScopeKey, setCurScopeKey] = useState(scopeKey);
  const [practice, setPractice] = useState(0); // > 0: đang ôn lại chủ đề đã học xong (mỗi lần bấm tăng 1 → lượt mới)
  const [q, setQ] = useState("");
  if (curScopeKey !== scopeKey) {
    setCurScopeKey(scopeKey);
    setDeck(null);
    setSpeaking(null);
    setPractice(0);
    setQ("");
  }
  const pickedMode = useRef(false);
  const modeRef = useRef<Mode>(lastMode);
  const PAD = tablet ? 24 : 16;
  const setMode = (m: Mode) => {
    void stopSpeaking();
    setSpeaking(null);
    pickedMode.current = true;
    modeRef.current = m;
    lastMode = m;
    setModeState(m);
    SecureStore.setItemAsync(STUDY_MODE_KEY, m).catch(() => {});
  };

  const load = useCallback(async () => {
    try {
      setError("");
      const saved = await SecureStore.getItemAsync(STUDY_MODE_KEY).catch(() => null);
      if (saved && (MODES as string[]).includes(saved) && !pickedMode.current) {
        modeRef.current = saved as Mode;
        lastMode = saved as Mode;
        setModeState(saved as Mode);
      }
      const qs = topic ? `?topic=${encodeURIComponent(topic)}` : "";
      const got = (await api<{ deck: Deck }>(`/vocab/decks/${encodeURIComponent(slug)}${qs}`)).deck;
      setDeck(got);
      if (
        !pickedMode.current &&
        modeRef.current !== "list" &&
        (got.topic || (!got.topics.length && got.words.length > 0)) &&
        got.words.filter((w) => w.learned).length === 0
      ) {
        modeRef.current = "flash";
        setModeState("flash");
      }
    } catch (e) {
      setError((e as Error).message);
    }
    // user: đổi tài khoản thì "đã có trong sổ" khác
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, topic, user]);
  // Mở lại màn (vd. quay về từ 1 chủ đề vừa thêm từ) → cập nhật số từ đã có trong sổ
  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        void stopSpeaking();
        setSpeaking(null);
      };
    }, [load]),
  );
  useEffect(() => {
    void stopSpeaking();
  }, [scopeKey]);

  /** Đọc từ (danh từ đọc kèm mạo từ); chạm lần nữa để dừng */
  const speak = ({ key, word, gender }: DeckWord) => {
    if (speaking === key) {
      stopSpeaking();
      setSpeaking(null);
      return;
    }
    setSpeaking(key);
    speakGerman(hasArticle(gender) ? `${gender} ${word}` : word, {
      onEnd: () => setSpeaking((s) => (s === key ? null : s)),
    }).catch(() => setSpeaking(null));
  };

  const markSaved = (keys: string[], learned = false) => {
    const set = new Set(keys);
    setDeck(
      (d) =>
        d && {
          ...d,
          words: d.words.map((w) => (set.has(w.key) ? { ...w, saved: true, learned: learned || w.learned } : w)),
        },
    );
  };
  /** Thêm 1 từ vào sổ */
  const addOne = async (key: string) => {
    if (busy === "all") return;
    setBusy((b) => new Set(b === "all" ? [] : b).add(key));
    try {
      await api(`/vocab/decks/${encodeURIComponent(slug)}`, {
        method: "POST",
        body: { keys: [key] },
      });
      markSaved([key]);
    } catch (e) {
      showError(e, t("decks.addFailed"));
    } finally {
      setBusy((b) => {
        if (b === "all") return b;
        const n = new Set(b);
        n.delete(key);
        return n;
      });
    }
  };
  /** Thêm mọi từ chưa có trong sổ (nhiều từ → hỏi lại trước) */
  const addAll = () => {
    if (!deck || busy === "all") return;
    const n = deck.words.filter((w) => !w.saved).length;
    if (n <= CONFIRM_OVER) return doAddAll();
    Alert.alert(t("decks.addAllConfirm", { n }), t("decks.addAllHint"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("decks.addAll", { n }), onPress: doAddAll },
    ]);
  };
  const doAddAll = async () => {
    if (!deck) return;
    const rest = deck.words.filter((w) => !w.saved).map((w) => w.key);
    setBusy("all");
    try {
      const { added } = await api<{ added: number }>(`/vocab/decks/${encodeURIComponent(slug)}`, { method: "POST", body: { keys: rest } });
      markSaved(rest);
      notice(t("decks.added", { n: added }));
    } catch (e) {
      showError(e, t("decks.addFailed"));
    } finally {
      setBusy(new Set());
    }
  };

  /** Thuộc 1 từ ở màn học → thêm vào sổ (khách: chỉ đánh dấu trong lượt này) */
  const learn = (w: DeckWord) => {
    markSaved([w.key], true);
    if (user)
      api<{ added: number; dayStreak?: number; studiedToday?: boolean }>(`/vocab/decks/${encodeURIComponent(slug)}`, {
        method: "POST",
        body: { keys: [w.key], learn: true, tested: mode !== "flash", tz: new Date().getTimezoneOffset() },
      })
        .then((r) => {
          if (r.dayStreak !== undefined) reportDayStreak(user.id, r.dayStreak, !!r.studiedToday);
        })
        .catch((e) => showError(e, t("study.learnFailed")));
  };

  const words = useMemo(() => deck?.words ?? [], [deck]);
  const saved = words.filter((w) => w.saved).length;
  const left = words.length - saved;
  const learned = words.filter((w) => w.learned).length;
  // Bộ chia chủ đề, chưa chọn chủ đề → danh sách chủ đề thay cho danh sách từ
  const topics = deck && !topic && deck.topics.length ? deck.topics : null;
  const canStudy = Boolean(deck && !topics && words.length > 0);
  const shownWords = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return words;
    return words.filter(
      (w) =>
        w.word.toLowerCase().includes(s) ||
        w.plural.toLowerCase().includes(s) ||
        w.meaning.toLowerCase().includes(s) ||
        w.example.toLowerCase().includes(s),
    );
  }, [words, q]);
  const studyPool = useMemo(
    () => (words.length < 4 && deck?.distractors?.length ? [...words, ...deck.distractors] : words),
    [words, deck],
  );
  const nextTopic = useMemo(() => {
    if (!deck?.topic || !deck.topics.length) return undefined;
    const idx = deck.topics.findIndex((tp) => tp.id === deck.topic!.id);
    const nxt = idx >= 0 && idx + 1 < deck.topics.length ? deck.topics[idx + 1] : null;
    return nxt
      ? {
          title: nxt.title,
          onPress: () => router.replace({ pathname: "/deck/[slug]/[topic]", params: { slug, topic: nxt.id } }),
        }
      : undefined;
  }, [deck, slug]);

  // Trang chủ đề hoặc bộ từ không chia chủ đề: biểu tượng · tên · tiến độ · chọn chế độ học
  const studyHeader = canStudy && deck && (
    <View style={{ gap: 14 }}>
      {deck.topic ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              backgroundColor: C.card2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 30 }}>{deck.topic.icon}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.h1}>{deck.topic.title}</Text>
            <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600" }}>
              {deck.title} · {t("decks.words", { n: words.length })}
              {!!user && learned > 0 && ` · ${t("decks.progress", { s: learned, n: words.length })}`}
            </Text>
          </View>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Text style={styles.h1}>{deck.title}</Text>
          <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600" }}>
            {t("decks.words", { n: words.length })}
            {!!user && learned > 0 && ` · ${t("decks.progress", { s: learned, n: words.length })}`}
          </Text>
        </View>
      )}
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.card2, overflow: "hidden" }}>
        <View style={{ width: `${(learned * 100) / Math.max(1, words.length)}%`, height: "100%", backgroundColor: C.ok }} />
      </View>
      {!user && <Text style={{ color: C.muted, fontSize: 13 }}>{t("study.guest")}</Text>}
      <ModeBar mode={mode} onChange={setMode} />
    </View>
  );

  // Chế độ học (không phải "Danh sách") → thẻ học thay cho danh sách từ
  if (canStudy && mode !== "list")
    return (
      <SafeAreaView style={styles.screen} edges={[]}>
        <Stack.Screen options={{ title: deck?.topic?.title ?? deck?.title ?? "" }} />
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
          contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: 60, gap: 20 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {studyHeader}
          <StudySession
            key={`${deck?.topic?.id ?? slug}|${mode}|${practice}|${user?.id ?? 0}`}
            words={words}
            pool={studyPool}
            mode={mode}
            icon={deck?.topic?.icon ?? "📚"}
            practice={practice > 0}
            loggedIn={!!user}
            onLearned={learn}
            onPractice={() => setPractice((p) => p + 1)}
            nextTopic={nextTopic}
          />
        </ScrollView>
      </SafeAreaView>
    );

  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <Stack.Screen options={{ title: deck?.topic?.title ?? deck?.title ?? "" }} />
      <FlatList<DeckWord | DeckTopic>
        contentInsetAdjustmentBehavior="automatic"
        data={topics ?? shownWords}
        keyExtractor={(x, i) => ("id" in x ? x.id : `${i}`)} // từ đồng âm ("die Bank" ngân hàng / ghế băng) → không dùng từ làm khoá
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 60 }}
        ListHeaderComponent={
          <View style={{ gap: 14, paddingTop: 8, paddingBottom: 18 }}>
            <ErrorText>{error}</ErrorText>
            {!deck && !error && <ActivityIndicator color={C.accentText} style={{ marginTop: 40 }} />}
            {!deck && !!error && <Button title={t("retry")} onPress={load} />}
            {studyHeader}
            {deck && !canStudy && !deck.topic && (
              <>
                <DeckCover deck={deck} big />
                <View style={{ gap: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    {!!deck.level && <LevelBadge level={deck.level} />}
                    <Text style={[styles.h1, { flex: 1 }]}>{deck.title}</Text>
                  </View>
                  {!!deck.description && <Text style={[styles.muted, { fontSize: 15, lineHeight: 21 }]}>{deck.description}</Text>}
                  <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600" }}>
                    {!!topics && `${t("decks.topics", { n: topics.length })} · `}
                    {t("decks.words", { n: deck.wordCount })}
                    {!!user && !!deck.learned && ` · ${t("decks.progress", { s: deck.learned, n: deck.wordCount })}`}
                  </Text>
                </View>
              </>
            )}
            {deck && !topics && (
              <>
                {!user ? (
                  <Button title={t("decks.loginToAdd")} variant="primary" onPress={() => router.push("/settings")} />
                ) : left > 0 ? (
                  <Button
                    title={t("decks.addAll", { n: left })}
                    variant="primary"
                    icon={<SymbolView name="plus" size={15} tintColor={C.onAccent} />}
                    onPress={addAll}
                    loading={busy === "all"}
                  />
                ) : (
                  <Button
                    title={t("decks.allSaved")}
                    variant="primary"
                    icon={<SymbolView name="rectangle.stack" size={15} tintColor={C.onAccent} />}
                    onPress={() => router.push("/review")}
                  />
                )}
                {words.length > 0 && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 40, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.card2 }}>
                    <SymbolView name="magnifyingglass" size={16} tintColor={C.muted} />
                    <TextInput
                      value={q}
                      onChangeText={setQ}
                      placeholder={t("vocab.search")}
                      placeholderTextColor={C.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      clearButtonMode="while-editing"
                      returnKeyType="search"
                      style={{ flex: 1, color: C.text, fontSize: 16, height: "100%" }}
                    />
                  </View>
                )}
              </>
            )}
          </View>
        }
        renderItem={({ item, index }) =>
          "id" in item ? (
            <TopicRow
              topic={item}
              first={index === 0}
              last={index === topics!.length - 1}
              onPress={() =>
                router.push({
                  pathname: "/deck/[slug]/[topic]",
                  params: { slug, topic: item.id },
                })
              }
            />
          ) : (
            <WordRow
              w={item}
              first={index === 0}
              last={index === shownWords.length - 1}
              speaking={speaking === item.key}
              busy={busy === "all" ? !item.saved : busy.has(item.key)}
              canAdd={!!user}
              onSpeak={() => speak(item)}
              onAdd={() => addOne(item.key)}
            />
          )
        }
        ListEmptyComponent={
          deck && !topics && words.length > 0 && q.trim() ? (
            <Text style={{ color: C.muted, fontSize: 15, textAlign: "center", paddingVertical: 28 }}>{t("vocab.noMatch")}</Text>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}
