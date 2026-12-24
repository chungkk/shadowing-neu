import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { LessonCard, LessonRow, SkeletonRow, finishedLessons } from "@/components/LessonCards";
import { Text } from "@/components/Text";
import { Button, ErrorText, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { C } from "@/lib/theme";

const GAP = 16;

/** Bài đã học xong (mở từ tab Cài đặt / Thống kê), học gần đây nhất trước */
export default function FinishedScreen() {
  const { width, tablet } = useLayout();
  const { t } = useI18n();
  const { user, ready } = useAuth();
  const { all, ownLessons, progressOf, progressReady, error, load } = useLibrary();
  const [refreshing, setRefreshing] = useState(false);

  const pad = tablet ? 20 : 16;
  const columns = tablet ? Math.min(4, Math.max(2, Math.floor((width - pad * 2 + GAP) / (260 + GAP)))) : 1;
  const cardWidth = (width - pad * 2 - GAP * (columns - 1)) / columns;
  const shown = useMemo(() => (user ? finishedLessons([...all, ...ownLessons], progressOf) : []), [user, all, ownLessons, progressOf]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("finished.title") }} />
      <FlatList
        key={columns}
        data={shown}
        numColumns={columns}
        keyExtractor={(l) => String(l.id)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 12, paddingBottom: 60, gap: columns === 1 ? 4 : GAP }}
        columnWrapperStyle={columns > 1 ? { gap: GAP } : undefined}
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
        ListHeaderComponent={<ErrorText>{error}</ErrorText>}
        renderItem={({ item: l }) => {
          const p = progressOf.get(`/lesson/${l.id}`);
          return columns === 1 ? <LessonRow l={l} p={p} /> : <LessonCard l={l} width={cardWidth} p={p} />;
        }}
        ListEmptyComponent={
          ready && !user ? (
            <View style={{ gap: 14, marginTop: 24 }}>
              <Text style={[styles.muted, { textAlign: "center" }]}>{t("finished.login")}</Text>
              <Button title={t("login")} variant="primary" onPress={() => router.push("/login")} />
            </View>
          ) : progressReady ? (
            <View style={{ gap: 6, marginTop: 24 }}>
              <Text style={{ color: C.text, fontSize: 16, fontWeight: "700", textAlign: "center" }}>{t("finished.empty")}</Text>
              <Text style={[styles.muted, { textAlign: "center" }]}>{t("finished.emptyHint")}</Text>
            </View>
          ) : error ? undefined : (
            <View>{Array.from({ length: 6 }, (_, i) => <SkeletonRow key={i} />)}</View>
          )
        }
      />
    </View>
  );
}
