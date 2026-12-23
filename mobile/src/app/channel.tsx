import { Stack, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { LessonCard, LessonRow, SkeletonRow, isFinished, orderForStudy, shortChannelName } from "@/components/LessonCards";
import { DISPLAY, Text } from "@/components/Text";
import { ErrorText, styles } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { C } from "@/lib/theme";

const GAP = 16;

/** Mọi bài của một kênh (bấm tên kênh ở tab Bài học): đang dở → chưa học → đã xong. name trống = các bài không có kênh */
export default function ChannelScreen() {
  const { name = "" } = useLocalSearchParams<{ name?: string }>();
  const { width, tablet } = useLayout();
  const { t } = useI18n();
  const { lessons, all, progressOf, error, load } = useLibrary();
  const [refreshing, setRefreshing] = useState(false);

  const pad = tablet ? 20 : 16;
  const columns = tablet ? Math.min(4, Math.max(2, Math.floor((width - pad * 2 + GAP) / (260 + GAP)))) : 1;
  const cardWidth = (width - pad * 2 - GAP * (columns - 1)) / columns;

  const shown = useMemo(() => orderForStudy(all.filter((l) => (l.channel?.trim() ?? "") === name), progressOf), [all, name, progressOf]);
  const done = shown.filter((l) => isFinished(l, progressOf.get(`/lesson/${l.id}`))).length;
  const avatar = shown.find((l) => l.channelAvatar)?.channelAvatar;
  const title = name ? shortChannelName(name) : t("lessons.otherChannel");

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title }} />
      <FlatList
        key={columns}
        data={shown}
        numColumns={columns}
        keyExtractor={(l) => String(l.id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 12, paddingBottom: 60, gap: columns === 1 ? 4 : GAP }}
        columnWrapperStyle={columns > 1 ? { gap: GAP } : undefined}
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
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 8 }}>
            {shown.length > 0 && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {!!avatar && <Image source={avatar} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2 }} contentFit="cover" />}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 20, fontWeight: "700" }} numberOfLines={2}>
                    {title}
                  </Text>
                  <Text style={styles.muted}>{t("lessons.channelCount", { n: shown.length, d: done })}</Text>
                </View>
              </View>
            )}
            <ErrorText>{error}</ErrorText>
          </View>
        }
        renderItem={({ item: l }) => {
          const p = progressOf.get(`/lesson/${l.id}`);
          return columns === 1 ? <LessonRow l={l} p={p} /> : <LessonCard l={l} width={cardWidth} p={p} />;
        }}
        ListEmptyComponent={
          lessons || error ? (
            <Text style={[styles.muted, { textAlign: "center", marginTop: 24 }]}>{t("lessons.noResults")}</Text>
          ) : (
            <View>{Array.from({ length: 6 }, (_, i) => <SkeletonRow key={i} />)}</View>
          )
        }
      />
    </View>
  );
}
