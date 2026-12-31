import { router } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { ActivityIndicator, FlatList, Keyboard, Linking, Pressable, View } from "react-native";
import { Sentence } from "./LessonMatchList";
import { SentencePlayer, type Track } from "./SentencePlayer";
import { SourceLine } from "./SentenceSource";
import { Text } from "./Text";
import { ErrorText } from "./ui";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { C, R } from "@/lib/theme";
import { fetchSentencePage, linesOf, useLineTranslation, type SentenceLine, type SentenceResult, type SentenceSource } from "@/lib/useSentenceSearch";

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
 * Khung nghe câu (như /tra-cau trên web, kiểu YouGlish), dùng chung cho màn Tra câu và Tra từ: câu đang nghe + bản dịch ở trên,
 * mọi câu có từ này (bài học lẫn kho câu) ở giữa, thanh điều khiển dưới đáy. Chạm câu nào phát câu đó, câu đang phát tự cuộn vào giữa.
 * Câu podcast phát từ file audio, câu YouTube đọc bằng giọng máy. Đặt `key` theo từ khoá để đổi từ thì làm lại từ đầu.
 */
export function SentenceResults({
  q,
  data,
  startAt,
  autoPlay = false,
  listOnly = false,
  hold = false,
  header,
  onPick,
}: {
  q: string;
  data: SentenceResult;
  startAt?: string; // câu mở đầu (lineKey); không có thì câu đầu
  autoPlay?: boolean; // mở ra là phát luôn; không thì chờ bấm
  listOnly?: boolean; // đang gõ tìm: chỉ hiện danh sách, chưa hiện trình phát
  hold?: boolean; // có bảng khác đè lên (giải thích từ) → dừng phát
  header?: ReactElement; // nằm đầu danh sách, cuộn theo
  onPick?: () => void;
}) {
  const { t } = useI18n();
  const { width } = useLayout();
  const [extra, setExtra] = useState<SentenceSource[]>([]);
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState("");
  const items = useMemo(() => [...data.items, ...extra], [data, extra]);
  const lines = useMemo(() => linesOf(items), [items]);
  const canMore = data.sources > items.length;

  const [at, setAt] = useState(() => Math.max(0, startAt ? lines.findIndex((l) => l.key === startAt) : 0));
  const [status, setStatus] = useState<"playing" | "paused" | "ended">(autoPlay ? "playing" : "ended");
  const [started, setStarted] = useState(autoPlay); // chưa nghe câu nào thì chưa dịch, chưa tự cuộn
  if ((hold || listOnly) && status === "playing") setStatus("paused");
  const [round, setRound] = useState(0);
  const [rate, setRate] = useState(1);
  const [trOn, setTrOn] = useState(true);
  const list = useRef<FlatList<SentenceLine>>(null);
  const line: SentenceLine | undefined = lines[at];
  const mediaWidth = Math.min(width, CONTENT_MAX) - PAD * 2;

  // Câu đang phát luôn nằm trong tầm nhìn của danh sách
  useEffect(() => {
    if (!started) return;
    list.current?.scrollToIndex({ index: at, viewPosition: 0.3, animated: true });
  }, [at, started]);

  // Một lượt tải trang sau tại một thời điểm (cuộn tới cuối danh sách)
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

  // Mỗi lần chọn câu = một lượt phát mới (round đổi → phát lại kể cả cùng câu)
  const go = (i: number) => {
    setAt(i);
    setStarted(true);
    setStatus("playing");
    setRound((n) => n + 1);
  };

  // Đọc xong câu thì dừng; bấm ⏭ để sang câu tiếp
  const done = (key: string) => {
    if (key === line?.key) setStatus("ended"); // báo xong của câu cũ (đã chuyển câu) → bỏ
  };

  const tr = useLineTranslation(lines, at, trOn && started);
  // Câu có file audio (podcast) phát đúng đoạn trong file; câu YouTube đọc bằng giọng máy — không phải chờ nạp video
  const track = useMemo<Track | null>(
    () => (line ? { key: line.key, ...(line.audio ? { audio: line.audio } : { tts: line.de.replace(/\*\*/g, "") }), from: line.from, until: line.until } : null),
    [line],
  );
  const src = line?.source;
  return (
    <View style={{ flex: 1, width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}>
      {/* Trình phát cố định */}
      {!listOnly && track && line && src && (
        <View style={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: 10, gap: 9, borderBottomWidth: 1, borderBottomColor: C.line }}>
          {/* Không có khung (podcast / giọng máy): player chạy trong khung cao 0, bù khoảng gap của cột */}
          <View style={{ height: 0, overflow: "hidden", marginBottom: -9 }}>
            <SentencePlayer
              track={track}
              round={round}
              paused={status !== "playing"}
              rate={rate}
              width={mediaWidth}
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
            {trOn && started && (
              <Text style={{ color: tr.error ? C.redText : C.muted, fontSize: 15, lineHeight: 21, minHeight: 21 }}>
                {tr.error ?? tr.text ?? "…"}
              </Text>
            )}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Chip label={`${rate}×`} a11y={t("sent.rate")} onPress={() => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length])} />
            <Chip label={t("sent.translate")} on={trOn} onPress={() => setTrOn((v) => !v)} />
            <View style={{ flex: 1 }} />
            {src.type === "lesson" ? (
              <Pressable
                onPress={() => {
                  setStatus((s) => (s === "playing" ? "paused" : s));
                  router.push({ pathname: "/lesson/[id]", params: { id: String(src.lessonId), cau: String((line.idx ?? src.idx) + 1) } });
                }}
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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={{ color: C.muted, fontSize: 15, textAlign: "center", padding: 24 }}>{t("sent.empty", { q })}</Text>}
        ListFooterComponent={
          <View style={{ padding: 12, gap: 8 }}>
            {busy && <ActivityIndicator color={C.accentText} />}
            <ErrorText>{moreError}</ErrorText>
          </View>
        }
        renderItem={({ item: l, index }) => {
          const on = !listOnly && index === at;
          return (
            <View>
              {l.first && (
                <View style={{ paddingHorizontal: PAD, paddingTop: 14, paddingBottom: 4 }}>
                  <SourceLine source={l.source} />
                </View>
              )}
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onPick?.();
                  go(index);
                }}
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

      {/* Thanh dưới đáy (như màn học): ⏮ ↺ ▶ ⏭ */}
      {!listOnly && track && (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-evenly", paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.background }}>
          <Ctl icon="backward.end.fill" label={t("sent.prev")} onPress={() => go(Math.max(0, at - 1))} disabled={at <= 0} />
          <Ctl icon="arrow.counterclockwise" label={t("sent.again")} onPress={() => go(at)} size={48} />
          <Ctl
            icon={status === "playing" ? "pause.fill" : "play.fill"}
            label={status === "playing" ? t("sent.pause") : t("sent.play")}
            primary
            size={56}
            onPress={() => {
              if (status === "ended") go(at);
              else setStatus(status === "playing" ? "paused" : "playing");
            }}
          />
          <Ctl icon="forward.end.fill" label={t("sent.next")} onPress={() => go(at + 1)} disabled={at + 1 >= lines.length} />
        </View>
      )}
    </View>
  );
}
