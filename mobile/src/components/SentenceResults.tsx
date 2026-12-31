import { useAudioPlayer } from "expo-audio";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { askLogin, showError } from "@/lib/dialogs";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { C, R, alpha, isDark } from "@/lib/theme";
import { fetchSentencePage, linesOf, plain, useLineTranslation, type SentenceLine, type SentenceResult, type SentenceSource } from "@/lib/useSentenceSearch";
import { useSentenceSpeech } from "@/lib/useSentenceSpeech";
import { useYtHidden } from "@/lib/videoPref";
import { Sentence } from "./LessonMatchList";
import LiveSpeech from "./LiveSpeech";
import { Mascot } from "./Mascot";
import { NavButton, SpeechResult, ToolIcon, cleanWord } from "./PlayerParts";
import { SentencePlayer, type Track } from "./SentencePlayer";
import { SourceLine } from "./SentenceSource";
import { Text } from "./Text";
import { WordHits, useWordHits } from "./WordHits";
import { WordSheet } from "./WordSheet";
import { ErrorText, Label } from "./ui";

const RATES = [1, 0.75, 0.5];
/** Video YouTube chưa có tiếng sau chừng này → đọc câu bằng giọng máy, không bắt người học chờ */
const YT_WAIT_MS = 5000;

const sourceUrlOf = (s: SentenceSource) => (s.type === "lesson" ? `/lesson/${s.lessonId}` : null);

/** Câu đang chọn: chạm từng từ để tra, từ đang tìm (**…**) tô đậm */
function TapSentence({ de, size, onWord }: { de: string; size: number; onWord: (w: string) => void }) {
  return (
    <Text style={{ color: C.text, fontSize: size, lineHeight: Math.round(size * 1.45) }}>
      {de.split(/\*\*(.+?)\*\*/g).flatMap((part, i) =>
        part.split(/(\s+)/).map((w, k) =>
          w.trim() ? (
            <Text key={`${i}-${k}`} onPress={() => onWord(w)} style={i % 2 ? { color: C.accentText, fontWeight: "800" } : undefined}>
              {w}
            </Text>
          ) : (
            w
          ),
        ),
      )}
    </Text>
  );
}

/**
 * Màn nghe câu có từ `q`, dựng như màn Shadowing: khung video trên cùng, thanh công cụ, thẻ từng câu của các bài, thanh nút dưới đáy có micro.
 * Tiếng thật từ video / podcast; video lỗi hoặc nạp quá lâu thì câu đó đọc bằng giọng máy.
 * Đặt `key` theo từ khoá để đổi từ thì làm lại từ đầu.
 */
export function SentenceResults({ q, data, startAt }: { q: string; data: SentenceResult; startAt?: string /* lineKey, không có thì câu đầu */ }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { width, tablet, fs } = useLayout();
  const insets = useSafeAreaInsets();
  const [extra, setExtra] = useState<SentenceSource[]>([]);
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const items = useMemo(() => [...data.items, ...extra], [data, extra]);
  const lines = useMemo(() => linesOf(items), [items]);
  const canMore = data.sources > items.length;

  const [at, setAt] = useState(() => Math.max(0, startAt ? lines.findIndex((l) => l.key === startAt) : 0));
  const [status, setStatus] = useState<"playing" | "paused" | "ended">("playing");
  const [round, setRound] = useState(0);
  const [rate, setRate] = useState(1);
  const [trOn, setTrOn] = useState(true);
  const [videoHidden, setVideoHidden] = useYtHidden(); // chung với màn học
  const list = useRef<FlatList<SentenceLine>>(null);
  const line: SentenceLine | undefined = lines[at];
  const playing = status === "playing";
  const pause = useCallback(() => setStatus((s) => (s === "playing" ? "paused" : s)), []);

  const hits = useWordHits(q);
  const best = hits.items.filter((w) => w.word.toLowerCase() === q.toLowerCase());
  const speech = useSentenceSpeech();
  const playback = useAudioPlayer(null, { keepAudioSessionActive: true }); // nghe lại bản ghi của mình
  const hush = () => {
    try {
      playback.pause();
    } catch {}
  };

  // Rời màn (mở bài học, tra từ khác…) → dừng, quay lại không tự phát
  const stopSpeech = useRef(speech.stop);
  useEffect(() => {
    stopSpeech.current = speech.stop;
  });
  useFocusEffect(
    useCallback(
      () => () => {
        pause();
        stopSpeech.current();
      },
      [pause],
    ),
  );

  // Câu đang phát luôn nằm trong tầm nhìn của danh sách
  const moved = useRef(!!startAt);
  useEffect(() => {
    if (!moved.current) return void (moved.current = true); // vừa mở ở câu đầu: để nguyên đầu danh sách
    if (at < lines.length) list.current?.scrollToIndex({ index: at, viewPosition: 0.2, animated: true });
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi đổi câu

  // Một lượt tải trang sau tại một thời điểm (cuộn tới cuối danh sách)
  const loading = useRef(false);
  const more = () => {
    if (loading.current || !canMore) return;
    loading.current = true;
    setBusy(true);
    setMoreError("");
    fetchSentencePage(q, items.length)
      .then(
        (r) => setExtra((x) => [...x, ...r.items]),
        (e: Error) => setMoreError(e.message),
      )
      .finally(() => {
        loading.current = false;
        setBusy(false);
      });
  };

  // Mỗi lần chọn câu = một lượt phát mới (round đổi → phát lại kể cả cùng câu)
  const go = (i: number) => {
    speech.stop();
    hush();
    setAt(i);
    setStatus("playing");
    setRound((n) => n + 1);
  };
  const toggle = () => {
    if (status === "ended") return go(at);
    speech.stop();
    hush();
    setStatus(playing ? "paused" : "playing");
  };
  // Đọc xong câu thì dừng; bấm ⏭ để sang câu tiếp
  const done = (key: string) => {
    if (key === line?.key) setStatus("ended"); // báo xong của câu cũ (đã chuyển câu) → bỏ
  };

  // ---- Video YouTube: đã phát được / không phát được ----
  const [okVids, setOkVids] = useState<Set<string>>(new Set());
  const [badVids, setBadVids] = useState<Set<string>>(new Set());
  const mark = (set: typeof setOkVids, vid?: string) => vid && set((s) => (s.has(vid) ? s : new Set(s).add(vid)));
  const yt = line?.yt && !badVids.has(line.yt) ? line.yt : undefined;
  const waiting = playing && !!yt && !okVids.has(yt);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => mark(setBadVids, yt), YT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting, yt, round]);
  const track = useMemo<Track | null>(
    () => (line ? { key: line.key, ...(line.audio ? { audio: line.audio } : yt ? { yt } : { tts: plain(line.de) }), from: line.from, until: line.until } : null),
    [line, yt],
  );
  // Câu kế tiếp ở video khác → nạp sẵn (chỉ khi video đang phát đã chạy, khỏi giành mạng)
  const next = useMemo(() => {
    if (yt && !okVids.has(yt)) return undefined;
    const n = lines.slice(at + 1, at + 6).find((l) => l.yt && l.yt !== yt && !badVids.has(l.yt));
    return n?.yt ? { yt: n.yt, from: n.from } : undefined;
  }, [lines, at, yt, okVids, badVids]);

  const tr = useLineTranslation(lines, at, trOn);

  // ---- Câu ⭐ ----
  const [stars, setStars] = useState<Map<string, number>>(new Map());
  const uid = user?.id;
  useEffect(() => {
    if (uid === undefined) return;
    let alive = true;
    api<{ stars: { id: number; text: string }[] }>("/stars").then(
      (r) => alive && setStars(new Map(r.stars.map((s) => [s.text.toLowerCase(), s.id]))),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [uid]);
  const toggleStar = async (l: SentenceLine) => {
    if (!user) return askLogin(t("player.needLogin"), t("player.needLoginBody"));
    const text = plain(l.de);
    const key = text.toLowerCase();
    const id = stars.get(key);
    const without = (s: Map<string, number>) => {
      const m = new Map(s);
      m.delete(key);
      return m;
    };
    try {
      if (id === undefined) {
        const { star } = await api<{ star: { id: number } }>("/stars", { method: "POST", body: { text, sourceUrl: sourceUrlOf(l.source), sourceTitle: l.source.title } });
        setStars((s) => new Map(s).set(key, star.id));
      } else {
        setStars(without);
        await api("/stars", { method: "DELETE", body: { id } });
      }
    } catch (e) {
      if (id !== undefined) setStars((s) => new Map(s).set(key, id));
      showError(e, t("player.saveFailed"));
    }
  };

  // Bảng giải thích đọc to và có micro riêng → dừng mọi tiếng ở màn này trước
  const quiet = () => {
    pause();
    speech.stop();
    hush();
  };
  const pickWord = (w: string, l: SentenceLine) => {
    const word = cleanWord(w);
    if (!word) return;
    quiet();
    hits.open(word, plain(l.de), undefined, { sourceUrl: sourceUrlOf(l.source), sourceTitle: l.source.title });
  };

  const recording = !!line && speech.recKey === line.key;
  const record = () => {
    if (!line) return;
    haptic.firm();
    if (speech.recKey) return speech.stop();
    void speech.start(line.key, plain(line.de), () => {
      pause();
      hush();
    });
  };
  const playRecording = (key: string) => {
    const uri = speech.recordings[key];
    if (!uri || speech.recKey) return;
    pause();
    try {
      playback.replace({ uri });
      playback.play();
    } catch {}
  };

  const mediaW = Math.min(width, tablet ? CONTENT_MAX : width);
  const mediaH = Math.round((mediaW * 9) / 16);
  const navSize = tablet ? 50 : 44;
  const midSize = tablet ? 54 : 48;
  const playSize = tablet ? 68 : 60;

  return (
    <View style={{ flex: 1 }}>
      {/* Khung phát (ẩn video: khung cao 0, tiếng vẫn chạy) */}
      {track && line && (
        <View style={{ alignSelf: "center", width: mediaW, height: videoHidden ? 0 : mediaH, overflow: "hidden", backgroundColor: "#000" }}>
          <SentencePlayer
            track={track}
            round={round}
            paused={!playing}
            rate={rate}
            width={mediaW}
            next={next}
            onDone={done}
            onStart={() => mark(setOkVids, yt)}
            onError={() => mark(setBadVids, yt)}
            onPaused={(p) => setStatus((s) => (s === "ended" ? s : p ? "paused" : "playing"))}
          />
          {!yt && (
            <View style={{ position: "absolute", top: 0, left: 0, width: mediaW, height: mediaH, alignItems: "center", justifyContent: "center", gap: 10, padding: 24, backgroundColor: C.card2 }}>
              <SymbolView name={line.audio ? "headphones" : "speaker.wave.2.fill"} size={34} tintColor={C.muted} />
              <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20, textAlign: "center" }} numberOfLines={2}>
                {line.source.title}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Thanh công cụ, như Shadowing */}
      {!!line && (
        <View style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6 }}>
          <ToolIcon icon="translate" on={trOn} hint={t("player.translation")} onPress={() => setTrOn((v) => !v)} />
          <ToolIcon
            icon="video"
            iconOn="video.slash"
            on={videoHidden}
            hint={t(videoHidden ? "player.showMedia" : "player.hideMedia")}
            onPress={() => {
              if (videoHidden) setBadVids(new Set()); // muốn xem video → thử nạp lại cả những video đã bỏ vì chậm
              setVideoHidden((v) => !v);
            }}
          />
          <View style={{ flex: 1 }} />
          <Text style={{ color: C.muted, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
            {at + 1} / {lines.length}
            {canMore ? "+" : ""}
          </Text>
          <ToolIcon
            icon="gauge.with.needle"
            on={rate !== 1}
            badge={rate !== 1 ? `${rate}×` : undefined}
            hint={t("player.a11yRate", { rate })}
            onPress={() => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length])}
          />
        </View>
      )}

      <FlatList
        ref={list}
        style={{ flex: 1 }}
        data={lines}
        keyExtractor={(l) => l.key}
        contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", paddingHorizontal: tablet ? 20 : 16, paddingTop: 6, paddingBottom: 32 }}
        onEndReached={more}
        onEndReachedThreshold={0.5}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: index * averageItemLength, animated: true });
          setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.2, animated: true }), 250);
        }}
        ListHeaderComponent={
          <View style={{ gap: 14, paddingBottom: 12 }}>
            {/* Nghĩa của từ; dạng chia hoặc chữ bị Telex bỏ dấu thì kèm từ gần nhất. Chạm → bảng giải thích */}
            {!hits.loading && (
              <WordHits
                q={q}
                items={best.length ? best : hits.items.slice(0, 1)}
                showTyped={!best.length}
                look={(w) => {
                  quiet();
                  hits.look(w);
                }}
              />
            )}
            {lines.length > 0 && <Label>{t("lookup.sentences", { n: data.sentences, w: q })}</Label>}
          </View>
        }
        ListEmptyComponent={<Text style={{ color: C.muted, fontSize: 15, textAlign: "center", padding: 24 }}>{t("sent.empty", { q })}</Text>}
        ListFooterComponent={
          <View style={{ padding: 12, gap: 8 }}>
            {busy && <ActivityIndicator color={C.accentText} />}
            <ErrorText>{moreError}</ErrorText>
          </View>
        }
        renderItem={({ item: l, index }) => {
          const on = index === at;
          const src = l.source;
          const text = plain(l.de);
          const starred = stars.has(text.toLowerCase());
          const check = speech.checks[l.key];
          const rec = speech.recKey === l.key;
          const trText = trOn ? tr.all[text] : undefined;
          return (
            <Pressable
              onPress={() => go(index)}
              accessibilityState={{ selected: on }}
              style={{
                marginBottom: 10,
                padding: tablet ? 16 : 14,
                borderRadius: R.lg,
                borderWidth: 1,
                borderColor: on ? alpha(C.accent, 0.45) : C.line,
                backgroundColor: on ? (rec ? C.candy : speech.recordings[l.key] ? C.leaf : C.aqua) : "transparent",
                gap: 6,
              }}
            >
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                {on ? <Mascot size={30} style={{ marginVertical: -4 }} /> : <Text style={{ color: C.muted, fontSize: 13, fontWeight: "700" }}>{index + 1}</Text>}
                <View style={{ flex: 1 }}>
                  <SourceLine source={src} />
                </View>
                <Pressable onPress={() => void toggleStar(l)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("player.starSentence")} accessibilityState={{ checked: starred }}>
                  <SymbolView name={starred ? "star.fill" : "star"} size={18} tintColor={starred ? C.amber : C.muted} />
                </Pressable>
              </View>
              {on ? (
                <TapSentence de={l.de} size={fs(17)} onWord={(w) => pickWord(w, l)} />
              ) : (
                <View style={{ flexDirection: "row" }}>
                  <Sentence de={l.de} size={fs(15)} />
                </View>
              )}
              {(!!trText || (on && trOn)) && (
                <Text style={{ color: on && tr.error ? C.redText : C.muted, fontSize: fs(14), lineHeight: fs(20) }}>{trText || (on && tr.error) || "…"}</Text>
              )}
              {speech.live?.key === l.key && (rec || (check && "loading" in check)) ? (
                <LiveSpeech target={text} heard={speech.live.text} level={speech.level} listening={rec} checking={!rec} fs={fs} />
              ) : (
                check && <SpeechResult check={check} fs={fs} hidden={false} />
              )}
              {on && src.type !== "podcast" && (
                <Pressable
                  onPress={() =>
                    src.type === "lesson"
                      ? router.push({ pathname: "/lesson/[id]", params: { id: String(src.lessonId), cau: String((l.idx ?? src.idx) + 1) } })
                      : void Linking.openURL(`https://www.youtube.com/watch?v=${src.sourceId}&t=${Math.floor(l.start)}s`)
                  }
                  accessibilityRole="link"
                  hitSlop={8}
                  style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingTop: 4 }}
                >
                  <SymbolView name={src.type === "lesson" ? "book" : "arrow.up.right"} size={13} tintColor={C.link} />
                  <Text style={{ color: C.link, fontSize: 13, fontWeight: "700" }}>{src.type === "lesson" ? t("sent.openLesson") : "YouTube"}</Text>
                </Pressable>
              )}
            </Pressable>
          );
        }}
      />

      {/* Thanh nút dưới đáy, như Shadowing: ⏮ ↺ ▶ 🎤 ⏭ */}
      {!!line && (
        <View style={{ backgroundColor: C.background, borderTopColor: C.line, borderTopWidth: 1, paddingHorizontal: 12, paddingTop: tablet ? 10 : 8, paddingBottom: Math.max(insets.bottom, tablet ? 12 : 8) }}>
          <View style={{ width: "100%", maxWidth: tablet ? 460 : 380, alignSelf: "center", flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" }}>
            <NavButton icon="backward.end.fill" label={t("player.a11yPrev")} onPress={() => go(at - 1)} disabled={at <= 0} size={navSize} />
            <Pressable
              onPress={() => go(at)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t("player.a11yReplay")}
              style={({ pressed }) => ({ width: midSize, height: midSize, borderRadius: midSize / 2, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
            >
              <SymbolView name="arrow.counterclockwise" size={tablet ? 22 : 19} weight="semibold" tintColor={C.text} />
            </Pressable>
            <Pressable
              onPress={toggle}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={t(playing ? "player.a11yPause" : "player.a11yPlay")}
              accessibilityState={{ busy: waiting }}
              style={({ pressed }) => ({ width: playSize, height: playSize, borderRadius: playSize / 2, backgroundColor: C.buttonBg, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
            >
              {waiting ? <ActivityIndicator color={C.onAccent} /> : <SymbolView name={playing ? "pause.fill" : "play.fill"} size={tablet ? 28 : 24} tintColor={C.onAccent} />}
            </Pressable>
            <Pressable
              onPress={record}
              accessibilityRole="button"
              accessibilityLabel={t(recording ? "player.a11yStopRecord" : "player.a11yRecord")}
              style={({ pressed }) => ({ width: midSize, height: midSize, borderRadius: midSize / 2, backgroundColor: recording ? (isDark() ? C.redDark : C.red) : C.coralBtn, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
            >
              <SymbolView name={recording ? "stop.fill" : "mic.fill"} size={tablet ? 22 : 19} tintColor="#ffffff" />
              {!!speech.recordings[line.key] && !recording && (
                <Pressable
                  onPress={() => playRecording(line.key)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("player.a11yPlayRecording")}
                  style={({ pressed }) => ({ position: "absolute", top: -6, right: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: C.raised, borderWidth: 1, borderColor: C.card, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
                >
                  <SymbolView name="speaker.wave.2.fill" size={11} tintColor={C.text} />
                </Pressable>
              )}
            </Pressable>
            <NavButton icon="forward.end.fill" label={t("player.a11yNext")} onPress={() => go(at + 1)} disabled={at + 1 >= lines.length} size={navSize} />
          </View>
        </View>
      )}
      <WordSheet {...hits.sheet} />
    </View>
  );
}
