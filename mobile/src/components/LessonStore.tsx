import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LESSON_PRICE } from "@shared/lesson-lock";
import { BrandBar } from "@/components/Brand";
import { LessonCard, LessonRow, type AddLesson, inLibrary, orderForStudy, shortChannelName } from "@/components/LessonCards";
import { FirstLessonCard } from "@/components/FirstLessonCard";
import { Mascot } from "@/components/Mascot";
import { OwnLessonForm } from "@/components/OwnLessons";
import { DISPLAY, Text } from "@/components/Text";
import { Button, LevelBadge, PageHeader, styles } from "@/components/ui";
import { ListLoader } from "@/components/MascotLoader";
import { isPodcastId, type LessonSummary, type ProgressSummary } from "@/lib/api";
import { useAddLesson } from "@/lib/add-lesson";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { usePoints } from "@/lib/points";
import { C, LEVELS, STICKER, alpha } from "@/lib/theme";

const SHELF_MAX = 10;

function Shelf({
  title,
  avatar,
  badge,
  lessons,
  cardWidth,
  pad,
  progressOf,
  onSeeAll,
  onAdd,
}: {
  title?: string;
  avatar?: string | null;
  badge?: string;
  lessons: LessonSummary[];
  cardWidth: number;
  pad: number;
  progressOf: Map<string, ProgressSummary>;
  onSeeAll?: () => void;
  onAdd?: AddLesson;
}) {
  const { t } = useI18n();
  const more = onSeeAll && lessons.length > SHELF_MAX;
  return (
    <View style={{ gap: 10, marginTop: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={onSeeAll}
          disabled={!onSeeAll}
          hitSlop={8}
          accessibilityRole={onSeeAll ? "button" : "header"}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, flex: 1, opacity: pressed ? 0.6 : 1 })}
        >
          {!!avatar && <Image source={avatar} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.card2 }} contentFit="cover" />}
          {badge ? (
            <LevelBadge level={badge} style={{ paddingHorizontal: 8, paddingVertical: 2 }} />
          ) : (
            <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 18, fontWeight: "700", letterSpacing: -0.2, flexShrink: 1 }} numberOfLines={1}>
              {shortChannelName(title ?? "")}
            </Text>
          )}
          <Text style={{ color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>{lessons.length}</Text>
        </Pressable>
        {onSeeAll && (
          <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("lessons.seeAll")}</Text>
            <SymbolView name="chevron.right" size={12} tintColor={C.accentText} weight="semibold" />
          </Pressable>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + 12}
        style={{ marginHorizontal: -pad, overflow: "visible" }}
        contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 6, gap: 12 }}
      >
        {(onSeeAll ? lessons.slice(0, SHELF_MAX) : lessons).map((l) => (
          <LessonCard
            key={l.id}
            l={l}
            width={cardWidth}
            p={progressOf.get(`/lesson/${l.id}`)}
            onAdd={onAdd}
          />
        ))}
        {more && (
          <Pressable
            onPress={onSeeAll}
            accessibilityRole="button"
            style={({ pressed }) => ({
              width: 120,
              borderRadius: 20,
              ...STICKER,
              backgroundColor: pressed ? C.card2 : C.card,
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            })}
          >
            <SymbolView name="arrow.right.circle.fill" size={32} tintColor={C.accentText} />
            <Text style={{ color: C.text, fontSize: 14, fontWeight: "700", textAlign: "center" }}>{t("lessons.showAll", { n: lessons.length })}</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function EmptyState({ title, text, action }: { title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 40, paddingHorizontal: 24 }}>
      <Mascot size={104} animated bob />
      <Text style={{ color: C.text, fontFamily: DISPLAY, fontWeight: "700", fontSize: 19, textAlign: "center" }}>{title}</Text>
      {!!text && <Text style={[styles.muted, { textAlign: "center", fontSize: 15, lineHeight: 21 }]}>{text}</Text>}
      {action && <Button title={action.label} variant="primary" onPress={action.onPress} style={{ marginTop: 6 }} />}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        if (!active) haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 5, bottom: 5 }}
      style={({ pressed }) => ({
        height: 36,
        justifyContent: "center",
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? C.text : C.line,
        backgroundColor: active ? C.text : pressed ? C.card2 : C.card,
      })}
    >
      <Text style={{ color: active ? C.background : C.text, fontWeight: "600", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

type Item = {
  key: string;
  shelf?: { title?: string; avatar?: string | null; badge?: string; lessons: LessonSummary[]; seeAllLevel?: string; channel?: string };
  row?: LessonSummary[];
};

/**
 * Kho bài: mọi bài theo trình độ / kênh. `tab` = tab Tiếng Đức của khách (có đầu trang thương hiệu).
 * Người đã đăng nhập vào từ nút "Thêm bài" của thư viện → bỏ các bài đã có.
 */
export function LessonStore({ tab = false }: { tab?: boolean }) {
  const { width, tablet } = useLayout();
  const { t } = useI18n();
  const PAD = tablet ? 20 : 16;
  const GAP = 16;
  const columns = tablet ? Math.min(4, Math.max(2, Math.floor((width - PAD * 2 + GAP) / (260 + GAP)))) : 1;
  const cardWidth = (width - PAD * 2 - GAP * (columns - 1)) / columns;
  const { lessons, all: every, ownLessons, ownStatus, progressOf, progressReady, picksLeft, error, load } = useLibrary();
  const all = useMemo(() => (tab ? every : every.filter((l) => !inLibrary(l, progressOf))), [tab, every, progressOf]);
  const { user } = useAuth();
  const reachable = useMemo(() => [...ownLessons, ...every], [ownLessons, every]);
  const onAdd = useAddLesson(picksLeft, load);
  const points = usePoints(user?.id) ?? 0;

  const [media, setMedia] = useState<"all" | "video" | "podcast">("all");
  const [pickedLevel, setLevel] = useState<string | null>(null);
  const level = pickedLevel && (!lessons || lessons.some((l) => l.level === pickedLevel)) ? pickedLevel : null; // trình độ vừa hết bài → bỏ lọc
  const [groupBy, setGroupBy] = useState<"level" | "channel">("level"); // mặc định A1 → C2 từ trên xuống, giống web

  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlatList<Item>>(null);

  const podcastCount = useMemo(() => all.filter((l) => isPodcastId(l.videoId)).length, [all]);
  const showMediaFilter = podcastCount > 0 && podcastCount < all.length;
  const mediaActive = showMediaFilter ? media : "all";
  const byMedia = useMemo(
    () => (mediaActive === "all" ? all : all.filter((l) => isPodcastId(l.videoId) === (mediaActive === "podcast"))),
    [all, mediaActive],
  );
  const baseMatching = byMedia;

  const levels = useMemo(
    () =>
      LEVELS.map((g) => ({ level: g.level, count: baseMatching.filter((l) => l.level === g.level).length })).filter(
        (g) => g.count > 0 || g.level === level,
      ),
    [baseMatching, level],
  );

  const shown = useMemo(
    () => orderForStudy(baseMatching.filter((l) => !level || l.level === level), progressOf),
    [baseMatching, level, progressOf],
  );

  const items = useMemo((): Item[] => {
    if (!level) {
      if (groupBy === "channel") {
        const other = t("lessons.otherChannel");
        const map = new Map<string, { title: string; avatar: string | null; lessons: LessonSummary[] }>();
        for (const l of shown) {
          const ch = l.channel?.trim() || other;
          const cur = map.get(ch);
          if (cur) {
            cur.lessons.push(l);
            if (!cur.avatar && l.channelAvatar) cur.avatar = l.channelAvatar;
          } else {
            map.set(ch, { title: ch, avatar: l.channelAvatar ?? null, lessons: [l] });
          }
        }
        return [...map.values()]
          .sort((a, b) => {
            if (a.title === other && b.title !== other) return 1;
            if (b.title === other && a.title !== other) return -1;
            return b.lessons.length - a.lessons.length || a.title.localeCompare(b.title);
          })
          .map((g) => ({
            key: `ch-${g.title}`,
            shelf: { title: g.title, avatar: g.avatar, lessons: g.lessons, channel: g.title === other ? "" : g.title },
          }));
      }
      const groups = new Map<string, LessonSummary[]>(LEVELS.map((g) => [g.level, []]));
      for (const l of shown) (groups.get(l.level) ?? groups.set(l.level, []).get(l.level)!).push(l);
      return [...groups]
        .filter(([, ls]) => ls.length)
        .map(([lv, ls]) => ({
          key: `shelf-${lv}`,
          shelf: { badge: lv, lessons: ls, seeAllLevel: lv },
        }));
    }
    const out: Item[] = [];
    for (let i = 0; i < shown.length; i += columns) {
      const row = shown.slice(i, i + columns);
      out.push({ key: row.map((l) => l.id).join("-"), row });
    }
    return out;
  }, [shown, columns, level, groupBy, t]);

  // Thẻ gọn như web: điện thoại thấy ~2 thẻ (thẻ thứ 2 lấp ló để biết vuốt được)
  const shelfCard = tablet ? 240 : Math.min(210, Math.round(width * 0.5));
  const seeLevel = (lv: string) => {
    setLevel(lv);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const header = (
    <View style={{ gap: 20, paddingTop: tablet ? 20 : 12, paddingBottom: 4 }}>
      {tab ? (
        <PageHeader title={t("lessons.title")} sub={t("lessons.subtitle")} />
      ) : (
        <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22 }}>
          {picksLeft > 0 ? t("library.pickText", { n: picksLeft }) : t("library.storeSub", { price: LESSON_PRICE, points: points.toLocaleString("vi-VN") })}
        </Text>
      )}

      {!tab && user && ownStatus && <OwnLessonForm userId={user.id} status={ownStatus} lessons={reachable} reload={load} />}

      {!!error && lessons && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: alpha(C.red, 0.1), borderWidth: 1, borderColor: alpha(C.red, 0.35) }}>
          <SymbolView name="wifi.exclamationmark" size={16} tintColor={C.redText} />
          <Text style={{ flex: 1, color: C.text, fontSize: 14 }} numberOfLines={2}>{t("lessons.loadError")}</Text>
          <Pressable onPress={load} hitSlop={8} accessibilityRole="button">
            <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("retry")}</Text>
          </Pressable>
        </View>
      )}

      {tab && <FirstLessonCard lessons={lessons} progressOf={progressOf} ready={progressReady} />}

      {/* Bộ lọc thư viện: 1 hàng cuộn ngang — Tất cả · Video · Podcast | A1 · A2 · B1 · B2 · Nhóm theo kênh */}
      {(showMediaFilter || levels.length > 0) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={t("lessons.filters")}
          contentContainerStyle={{ gap: 8, alignItems: "center" }}
          style={{ marginHorizontal: -PAD }}
        >
          <View style={{ width: PAD - 8 }} />
          <Chip
            label={t("lessons.all")}
            active={mediaActive === "all" && !level}
            onPress={() => {
              setMedia("all");
              setLevel(null);
            }}
          />
          {showMediaFilter && (
            <>
              <Chip
                label={t("lessons.video")}
                active={mediaActive === "video"}
                onPress={() => setMedia(mediaActive === "video" ? "all" : "video")}
              />
              <Chip
                label={t("lessons.podcast")}
                active={mediaActive === "podcast"}
                onPress={() => setMedia(mediaActive === "podcast" ? "all" : "podcast")}
              />
            </>
          )}
          {levels.length > 0 && <View style={{ width: 1, height: 22, backgroundColor: C.line, marginHorizontal: 2 }} />}
          {levels.map((g) => (
            <Chip key={g.level} label={g.level} active={level === g.level} onPress={() => setLevel(level === g.level ? null : g.level)} />
          ))}
          {!level && (
            <Chip
              label={t("lessons.groupLevel")}
              active={groupBy === "level"}
              onPress={() => setGroupBy((g) => (g === "level" ? "channel" : "level"))}
            />
          )}
          <View style={{ width: PAD - 8 }} />
        </ScrollView>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      {tab && <BrandBar />}
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(it) => it.key}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior={tab ? undefined : "automatic"}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 120, gap: level && columns === 1 ? 4 : GAP }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.accentText}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={header}
        renderItem={({ item }) =>
          item.shelf ? (
            <Shelf
              title={item.shelf.title}
              avatar={item.shelf.avatar}
              badge={item.shelf.badge}
              lessons={item.shelf.lessons}
              cardWidth={shelfCard}
              pad={PAD}
              progressOf={progressOf}
              onAdd={onAdd}
              onSeeAll={
                item.shelf.seeAllLevel
                  ? () => seeLevel(item.shelf!.seeAllLevel!)
                  : () => router.push({ pathname: "/channel", params: { name: item.shelf!.channel ?? "" } })
              }
            />
          ) : columns === 1 ? (
            <LessonRow
              l={item.row![0]}
              p={progressOf.get(`/lesson/${item.row![0].id}`)}
              onAdd={onAdd}
            />
          ) : (
            <View style={{ flexDirection: "row", gap: GAP }}>
              {item.row!.map((l) => (
                <LessonCard
                  key={l.id}
                  l={l}
                  width={cardWidth}
                  p={progressOf.get(`/lesson/${l.id}`)}
                  onAdd={onAdd}
                />
              ))}
            </View>
          )
        }
        ListEmptyComponent={
          lessons === null ? (
            error ? (
              <EmptyState title={t("lessons.loadError")} text={error} action={{ label: t("retry"), onPress: load }} />
            ) : (
              <ListLoader />
            )
          ) : level || mediaActive !== "all" ? (
            <EmptyState
              title={t("lessons.noResults")}
              text={level ? t("lessons.noResultsHint") : t("lessons.noFilterResultsHint")}
              action={{
                label: t("lessons.clearFilter"),
                onPress: () => {
                  setLevel(null);
                  setMedia("all");
                },
              }}
            />
          ) : (
            <EmptyState title={t("lessons.empty")} text={t("lessons.emptyHint")} />
          )
        }
      />
    </SafeAreaView>
  );
}
