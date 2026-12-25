import { router, Stack, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image } from "expo-image";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { EmptyState, ErrorText, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api } from "@/lib/api";
import { useAdminGuard, type AdminPodcastChannel } from "@/lib/admin";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C, R, STICKER } from "@/lib/theme";

/** Admin: chọn kênh podcast đã lưu để đăng bài từ tập trong RSS (thêm kênh mới vẫn làm trên web) */
export default function AdminPodcastChannels() {
  const { isAdmin } = useAdminGuard();
  const { t } = useI18n();
  const [channels, setChannels] = useState<AdminPodcastChannel[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setChannels((await api<{ channels: AdminPodcastChannel[] }>("/admin/podcasts")).channels);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) void load();
    }, [isAdmin, load]),
  );

  if (!isAdmin) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("admin.podcastPost") }} />
      <FlatList
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 10 }}
        data={channels ?? []}
        keyExtractor={(c) => String(c.id)}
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
          <View style={{ gap: 6, marginBottom: 4 }}>
            <Text style={styles.muted}>{t("admin.podcastPickChannel")}</Text>
            <ErrorText>{error}</ErrorText>
          </View>
        }
        ListEmptyComponent={
          channels === null ? (
            !error ? <MascotLoader style={{ marginTop: 24 }} /> : undefined
          ) : (
            <EmptyState title={t("admin.podcastNoChannels")} body={t("admin.podcastNoChannelsHint")} />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/admin/podcasts/[id]", params: { id: String(item.id), title: item.title } })}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: R.lg,
              backgroundColor: pressed ? C.card2 : C.card,
              ...STICKER,
            })}
          >
            <Image source={item.avatar} alt="" style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: C.card2 }} contentFit="cover" />
            <Text style={{ flex: 1, color: C.text, fontSize: 16, fontWeight: "700" }} numberOfLines={2}>
              {item.title}
            </Text>
            <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
          </Pressable>
        )}
      />
    </View>
  );
}
