import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { ActionSheetModal, EmptyState, ErrorText, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api, ApiError } from "@/lib/api";
import { useAdminGuard, type AdminPodcastEpisode } from "@/lib/admin";
import { showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C, R, STICKER, alpha } from "@/lib/theme";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const PAGE = 30;
// Tập không có transcript → server tạo phụ đề bằng Whisper, có thể mất vài phút
const POST_TIMEOUT_MS = 10 * 60_000;

type Filter = "todo" | "done" | "all";

function Chip({ label, count, on, onPress }: { label: string; count: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 32, borderRadius: 16, borderWidth: 1, borderColor: on ? C.text : C.border, backgroundColor: on ? C.text : C.card }}
    >
      <Text style={{ color: on ? C.background : C.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      <Text style={{ color: on ? C.background : C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>{count}</Text>
    </Pressable>
  );
}

const fmtDuration = (s: number | null) => {
  if (s == null || !Number.isFinite(s)) return "";
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}′`;
};

/** Admin: các tập của 1 kênh podcast — chọn trình độ rồi đăng bài ngay trên app (POST /lessons { channelId, guid }) */
export default function AdminPodcastEpisodes() {
  const { isAdmin } = useAdminGuard();
  const { t, lang } = useI18n();
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const [data, setData] = useState<{ total: number; episodes: AdminPodcastEpisode[]; channelTitle: string } | null>(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(PAGE);
  const [filter, setFilter] = useState<Filter>("todo");
  const [refreshing, setRefreshing] = useState(false);
  const [picking, setPicking] = useState<AdminPodcastEpisode | null>(null);
  const [posting, setPosting] = useState<Record<string, string>>({}); // guid → trình độ đang đăng
  // Trình độ vừa đăng gần nhất: đưa lên đầu bảng chọn (giống "Thêm bài nhanh" trên web)
  const [lastLevel, setLastLevel] = useState<string>("B1");

  const load = useCallback(
    async (opts: { fresh?: boolean; count?: number } = {}) => {
      try {
        setError("");
        const r = await api<{ channel: { title: string }; total: number; episodes: AdminPodcastEpisode[] }>(
          `/admin/podcasts/${id}?n=${opts.count ?? n}${opts.fresh ? "&fresh=1" : ""}`,
        );
        setData({ total: r.total, episodes: r.episodes, channelTitle: r.channel.title });
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [id, n],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const post = async (ep: AdminPodcastEpisode, level: string) => {
    setLastLevel(level);
    setPosting((p) => ({ ...p, [ep.guid]: level }));
    try {
      const r = await api<{ id: number }>("/lessons", {
        method: "POST",
        body: { channelId: Number(id), guid: ep.guid, title: ep.title, level },
        timeoutMs: POST_TIMEOUT_MS,
      });
      setData((d) => d && { ...d, episodes: d.episodes.map((e) => (e.guid === ep.guid ? { ...e, lesson: { id: r.id, published: true } } : e)) });
    } catch (e) {
      // 409: tập đã có bài (vd. vừa đăng trên web) → đánh dấu luôn
      const dupId = e instanceof ApiError && e.status === 409 ? (e.data as { id?: number } | undefined)?.id : undefined;
      if (dupId) setData((d) => d && { ...d, episodes: d.episodes.map((x) => (x.guid === ep.guid ? { ...x, lesson: { id: dupId, published: true } } : x)) });
      else showError(e);
    } finally {
      setPosting((p) => {
        const { [ep.guid]: _, ...rest } = p;
        return rest;
      });
    }
  };

  const eps = useMemo(() => data?.episodes ?? [], [data]);
  const doneCount = eps.filter((e) => e.lesson).length;
  const shown = eps.filter((e) => (filter === "all" ? true : filter === "done" ? !!e.lesson : !e.lesson || !!posting[e.guid]));
  const fmtDate = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString(lang, { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

  if (!isAdmin) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: data?.channelTitle || title || t("admin.podcastPost") }} />
      <FlatList
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 10 }}
        data={shown}
        keyExtractor={(e) => e.guid}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.accentText}
            onRefresh={async () => {
              setRefreshing(true);
              await load({ fresh: true });
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 2 }}>
            <ErrorText>{error}</ErrorText>
            {data && (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <Chip label={t("admin.podcastTodo")} count={eps.length - doneCount} on={filter === "todo"} onPress={() => setFilter("todo")} />
                  <Chip label={t("admin.podcastDone")} count={doneCount} on={filter === "done"} onPress={() => setFilter("done")} />
                  <Chip label={t("lessons.all")} count={eps.length} on={filter === "all"} onPress={() => setFilter("all")} />
                </ScrollView>
                <Text style={{ color: C.muted, fontSize: 12 }}>{t("admin.podcastHint")}</Text>
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          data === null ? (
            !error ? <MascotLoader style={{ marginTop: 24 }} /> : undefined
          ) : (
            <EmptyState title={t("admin.podcastEmpty")} body={filter === "todo" ? t("admin.podcastEmptyTodo") : ""} />
          )
        }
        ListFooterComponent={
          data && data.total > eps.length ? (
            <Pressable
              onPress={() => {
                const next = n + PAGE;
                setN(next);
              }}
              accessibilityRole="button"
              style={({ pressed }) => ({ alignSelf: "center", paddingVertical: 10, paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("admin.podcastMore", { n: eps.length, total: data.total })}</Text>
            </Pressable>
          ) : undefined
        }
        renderItem={({ item: ep }) => {
          const busy = posting[ep.guid];
          const meta = [fmtDate(ep.pubDate), fmtDuration(ep.duration)].filter(Boolean).join(" · ");
          return (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: R.lg, backgroundColor: C.card, ...STICKER }}>
              <Image source={ep.image} alt="" style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: C.card2, opacity: ep.lesson ? 0.6 : 1 }} contentFit="cover" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: C.text, fontSize: 15, fontWeight: "600", lineHeight: 20 }} numberOfLines={2}>
                  {ep.title}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {!!meta && <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>{meta}</Text>}
                  {ep.hasTranscript && <SymbolView name="text.quote" size={12} tintColor={C.muted} accessibilityLabel={t("admin.podcastHasTranscript")} />}
                </View>
              </View>
              {ep.lesson ? (
                <Pressable
                  onPress={() => router.push(`/lesson/${ep.lesson!.id}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: alpha(C.okText, 0.12), opacity: pressed ? 0.6 : 1 })}
                >
                  <SymbolView name="checkmark" size={11} tintColor={C.okText} weight="bold" />
                  <Text style={{ color: C.okText, fontSize: 13, fontWeight: "700" }}>{ep.lesson.published ? t("admin.podcastPosted") : t("admin.podcastPostedDraft")}</Text>
                </Pressable>
              ) : busy ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, height: 32 }}>
                  <ActivityIndicator size="small" color={C.accentText} />
                  <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }}>{busy}</Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => setPicking(ep)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t("admin.podcastPostBtn")}: ${ep.title}`}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: pressed ? C.accentText : C.buttonBg })}
                >
                  <SymbolView name="plus" size={11} tintColor={C.onAccent} weight="bold" />
                  <Text style={{ color: C.onAccent, fontSize: 13, fontWeight: "700" }}>{t("admin.podcastPostBtn")}</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />
      <ActionSheetModal
        visible={!!picking}
        title={picking?.title}
        message={picking ? (picking.hasTranscript ? t("admin.podcastPickLevel") : t("admin.podcastPickLevelWhisper")) : undefined}
        onClose={() => setPicking(null)}
        options={[lastLevel, ...LEVELS.filter((l) => l !== lastLevel)].map((lv) => ({
          label: t("admin.podcastPostAt", { level: lv }),
          icon: lv === lastLevel ? "star.fill" : "plus.circle",
          onPress: () => {
            const ep = picking;
            setPicking(null);
            if (ep) void post(ep, lv);
          },
        }))}
      />
    </View>
  );
}
