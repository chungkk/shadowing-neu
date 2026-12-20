import { Stack, router, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sentence } from "@/components/LessonMatchList";
import { SentencePlayer, type Track } from "@/components/SentencePlayer";
import { SourceLine } from "@/components/SentenceSource";
import { Text } from "@/components/Text";
import { ErrorText } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { C, R } from "@/lib/theme";
import { useYtHidden } from "@/lib/videoPref";
import { fetchSentencePage, linesOf, useLineTranslation, useSentenceSearch, type SentenceLine, type SentenceSource } from "@/lib/useSentenceSearch";

const GAP_MS = 600; // nghỉ giữa hai câu khi tự chuyển
const RATES = [1, 0.75, 0.5];
const PAD = 16;

/** Nút tròn ở thanh dưới đáy — cùng cỡ với thanh điều khiển màn học (⏮ 44 · ↺ 48 · ▶ 56) */
function Ctl({ icon, label, onPress, disabled, primary, size = 44 }: { icon: SFSymbol; label: string; onPress: () => void; disabled?: boolean; primary?: boolean; size?: number }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary ? C.buttonBg : C.card2,
        opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
      })}
    >
      <SymbolView name={icon} size={primary ? 23 : 18} tintColor={primary ? C.onAccent : C.text} weight="semibold" />
    </Pressable>
  );
}

function Chip({ label, on, onPress, a11y }: { label: string; on?: boolean; onPress: () => void; a11y?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={on === undefined ? "button" : "switch"}
      accessibilityState={on === undefined ? undefined : { checked: on }}
      accessibilityLabel={a11y}
      hitSlop={6}
      style={({ pressed }) => ({
        paddingHorizontal: 11,
        height: 32,
        borderRadius: 99,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: on ? C.accent : C.border,
        backgroundColor: on ? C.accentSoft : C.card,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: on ? C.accentText : C.text, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{label}</Text>
    </Pressable>
  );
}

/**
 * Tra câu + phát lần lượt (như /tra-cau trên web, kiểu YouGlish): video / podcast cố định trên đầu, câu đang phát + điều khiển,
 * dưới là mọi câu có từ này (bài học lẫn kho câu) — chạm câu nào phát câu đó, câu đang phát tự cuộn vào giữa.
 * Mở từ ô tra ở tab Từ vựng: `q` = từ khoá, `at` = câu chạm vào (không có thì phát từ câu đầu).
 */
export default function SentencesScreen() {
  const { t } = useI18n();
  const { width } = useLayout();
  const headerHeight = useHeaderHeight(); // header trong suốt (iOS) nằm đè lên màn → chừa chỗ
  const params = useLocalSearchParams<{ q: string; at?: string }>();
  const q = (params.q ?? "").trim();
  const { data, error } = useSentenceSearch(q);

  const [extra, setExtra] = useState<SentenceSource[]>([]);
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const items = useMemo(() => [...(data?.items ?? []), ...extra], [data, extra]);
  const lines = useMemo(() => linesOf(items), [items]);
  const canMore = !!data && data.sources > items.length;

  const [at, setAt] = useState(-1); // -1 = chưa chọn câu (đang tải)
  const [status, setStatus] = useState<"playing" | "paused" | "ended">("playing");
  const [round, setRound] = useState(0);
  const [rate, setRate] = useState(1);
  const [auto, setAuto] = useState(false); // mặc định: đọc xong câu thì dừng, bấm ⏭ / bật "Tự chuyển câu" để đi tiếp
  const [trOn, setTrOn] = useState(true);
  const [ytHidden, setYtHidden] = useYtHidden(); // chung cả app, mặc định ẩn video YouTube (vẫn phát tiếng)
  const next = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const list = useRef<FlatList<SentenceLine>>(null);
  const line = at >= 0 ? lines[at] : undefined;
  const mediaWidth = Math.min(width, CONTENT_MAX) - PAD * 2;

  // Tải xong trang đầu → vào câu được chạm (hoặc câu đầu)
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !lines.length) return;
    started.current = true;
    const i = params.at ? lines.findIndex((l) => l.key === params.at) : 0;
    setAt(Math.max(0, i));
  }, [lines, params.at]);
  useEffect(() => () => clearTimeout(next.current), []);

  // Câu đang phát luôn nằm trong tầm nhìn của danh sách
  useEffect(() => {
    if (at < 0) return;
    list.current?.scrollToIndex({ index: at, viewPosition: 0.3, animated: true });
  }, [at]);

  // Một lượt tải trang sau tại một thời điểm (cuộn tới cuối + hết câu khi tự chuyển dùng chung lượt đang chạy)
  const loading = useRef<Promise<boolean> | null>(null);
  const more = (): Promise<boolean> => {
    if (loading.current) return loading.current;
    if (!canMore) return Promise.resolve(false);
    setBusy(true);
    setMoreError("");
    loading.current = fetchSentencePage(q, items.length)
      .then((r) => {
        setExtra((x) => [...x, ...r.items]);
        return r.items.length > 0;
      })
      .catch((e: Error) => {
        setMoreError(e.message);
        return false;
      })
      .finally(() => {
        loading.current = null;
        setBusy(false);
      });
    return loading.current;
  };

  // Mỗi lần chọn câu = một lượt mới; việc hẹn giờ / tải trang của lượt cũ không được đổi câu nữa
  const gen = useRef(0);
  const go = (i: number) => {
    clearTimeout(next.current);
    gen.current++;
    setAt(i);
    setStatus("playing");
    setRound((n) => n + 1);
  };

  const done = (key: string) => {
    if (key !== line?.key) return; // báo xong của câu cũ (đã chuyển câu) → bỏ
    if (!auto) return setStatus("ended");
    const g = gen.current;
    const step = () => {
      if (g === gen.current) next.current = setTimeout(() => g === gen.current && go(at + 1), GAP_MS);
    };
    if (at + 1 < lines.length) return step();
    // Hết các câu đã tải → tải trang sau rồi phát tiếp (trừ khi người dùng đã chọn câu khác trong lúc tải)
    void more().then((ok) => {
      if (g !== gen.current) return;
      if (ok) step();
      else setStatus("ended");
    });
  };

  const tr = useLineTranslation(lines, at, trOn);
  const track = useMemo<Track | null>(() => (line ? { key: line.key, yt: line.yt, audio: line.audio, start: line.start, end: line.end } : null), [line]);
  const src = line?.source;
  // Câu kế tiếp nằm ở video YouTube khác → trình phát thứ hai nạp sẵn video đó (chuyển câu không phải chờ tải)
  const nextYt = useMemo(() => {
    if (at < 0) return undefined;
    const n = lines.slice(at + 1).find((l) => l.yt && l.yt !== lines[at]?.yt);
    return n?.yt ? { yt: n.yt, start: n.start } : undefined;
  }, [lines, at]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background, paddingTop: headerHeight }} edges={["bottom"]}>
      <Stack.Screen options={{ title: data ? `${data.word} · ${t("sent.n", { n: data.sentences })}` : q || t("sent.title") }} />
      {!data ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: PAD }}>
          {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={C.accentText} />}
        </View>
      ) : !lines.length ? (
        <Text style={{ color: C.muted, fontSize: 15, textAlign: "center", padding: 24 }}>{t("sent.empty", { q })}</Text>
      ) : (
        <View style={{ flex: 1, width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}>
          {/* Trình phát cố định */}
          {track && line && src && (
            <View style={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: 10, gap: 9, borderBottomWidth: 1, borderBottomColor: C.line }}>
              {/* Không có khung (podcast / ẩn video): player vẫn chạy trong khung cao 0, bù khoảng gap của cột */}
              <View style={!track.yt || ytHidden ? { height: 0, overflow: "hidden", marginBottom: -9 } : undefined}>
                <SentencePlayer
                  track={track}
                  round={round}
                  paused={status !== "playing"}
                  rate={rate}
                  width={mediaWidth}
                  next={nextYt}
                  onDone={done}
                  onPaused={(p) => setStatus((s) => (s === "ended" ? s : p ? "paused" : "playing"))}
                />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <SourceLine source={src} />
                </View>
                <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
                  {at + 1} / {lines.length}
                  {canMore ? "+" : ""}
                </Text>
              </View>
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: "row" }}>
                  <Sentence de={line.de} size={17} />
                </View>
                {trOn && (
                  <Text style={{ color: tr.error ? C.redText : C.muted, fontSize: 15, lineHeight: 21, minHeight: 21 }}>
                    {tr.error ?? tr.text ?? "…"}
                  </Text>
                )}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Chip label={`${rate}×`} a11y={t("sent.rate")} onPress={() => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length])} />
                <Chip label={t("sent.translate")} on={trOn} onPress={() => setTrOn((v) => !v)} />
                {!!track.yt && <Chip label={t("sent.video")} on={!ytHidden} onPress={() => setYtHidden((v) => !v)} />}
                <View style={{ flex: 1 }} />
                {src.type === "lesson" ? (
                  <Pressable
                    onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: String(src.lessonId), cau: String((line.idx ?? src.idx) + 1) } })}
                    accessibilityRole="link"
                    hitSlop={8}
                    style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                  >
                    <SymbolView name="book" size={13} tintColor={C.link} />
                    <Text style={{ color: C.link, fontSize: 13, fontWeight: "700" }}>{t("sent.openLesson")}</Text>
                  </Pressable>
                ) : src.type === "youtube" ? (
                  <Pressable
                    onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${src.sourceId}&t=${Math.floor(line.start)}s`)}
                    accessibilityRole="link"
                    hitSlop={8}
                    style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                  >
                    <Text style={{ color: C.link, fontSize: 13, fontWeight: "700" }}>YouTube</Text>
                    <SymbolView name="arrow.up.right" size={11} tintColor={C.link} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}

          {/* Mọi câu */}
          <FlatList
            ref={list}
            data={lines}
            keyExtractor={(l) => l.key}
            contentContainerStyle={{ paddingBottom: 24 }}
            onEndReached={() => void more()}
            onEndReachedThreshold={0.5}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              list.current?.scrollToOffset({ offset: index * averageItemLength, animated: true });
              setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: true }), 250);
            }}
            ListFooterComponent={
              <View style={{ padding: 12, gap: 8 }}>
                {busy && <ActivityIndicator color={C.accentText} />}
                <ErrorText>{moreError}</ErrorText>
              </View>
            }
            renderItem={({ item: l, index }) => {
              const on = index === at;
              return (
                <View>
                  {l.first && (
                    <View style={{ paddingHorizontal: PAD, paddingTop: 14, paddingBottom: 4 }}>
                      <SourceLine source={l.source} />
                    </View>
                  )}
                  <Pressable
                    onPress={() => go(index)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 10,
                      marginHorizontal: PAD - 8,
                      paddingHorizontal: 8,
                      paddingVertical: 9,
                      borderRadius: R.sm,
                      backgroundColor: on ? C.accentSoft : pressed ? C.card2 : "transparent",
                    })}
                  >
                    <SymbolView name={on && status === "playing" ? "speaker.wave.2.fill" : "play.circle"} size={18} tintColor={on ? C.accentText : C.muted} style={{ marginTop: 2 }} />
                    <Sentence de={l.de} size={14} />
                  </Pressable>
                </View>
              );
            }}
          />

          {/* Thanh dưới đáy (như màn học): tự chuyển câu · ⏮ ↺ ▶ ⏭ */}
          {track && (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-evenly", paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.background }}>
              <Pressable
                onPress={() => {
                  haptic.select();
                  setAuto((a) => !a);
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: auto }}
                accessibilityLabel={t("sent.auto")}
                hitSlop={4}
                style={({ pressed }) => ({
                  height: 36,
                  paddingHorizontal: 10,
                  borderRadius: 18,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  borderWidth: 1,
                  borderColor: auto ? C.accent : C.border,
                  backgroundColor: auto ? C.accentSoft : "transparent",
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <SymbolView name="arrow.right.to.line" size={13} tintColor={auto ? C.accentText : C.muted} weight="semibold" />
                <Text maxFontSizeMultiplier={1.2} style={{ color: auto ? C.accentText : C.muted, fontSize: 12.5, fontWeight: "700" }}>
                  {t("sent.autoShort")}
                </Text>
              </Pressable>
              <Ctl icon="backward.end.fill" label={t("sent.prev")} onPress={() => go(Math.max(0, at - 1))} disabled={at <= 0} />
              <Ctl icon="arrow.counterclockwise" label={t("sent.again")} onPress={() => go(at)} size={48} />
              <Ctl
                icon={status === "playing" ? "pause.fill" : "play.fill"}
                label={status === "playing" ? t("sent.pause") : t("sent.play")}
                primary
                size={56}
                onPress={() => {
                  clearTimeout(next.current);
                  if (status === "ended") go(at);
                  else setStatus(status === "playing" ? "paused" : "playing");
                }}
              />
              <Ctl icon="forward.end.fill" label={t("sent.next")} onPress={() => go(at + 1)} disabled={at + 1 >= lines.length} />
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
