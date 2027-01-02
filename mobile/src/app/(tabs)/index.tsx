import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrandBar } from "@/components/Brand";
import { LessonCard, LessonTile, inLibrary, orderForLibrary } from "@/components/LessonCards";
import { LessonStore } from "@/components/LessonStore";
import { Mascot } from "@/components/Mascot";
import { ListLoader } from "@/components/MascotLoader";
import { OwnPendingList, useOwnPendingPoll } from "@/components/OwnLessons";
import { DISPLAY, Text } from "@/components/Text";
import { Button, Card, ErrorText, PageHeader, styles } from "@/components/ui";
import type { OwnPending } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useLayout } from "@/lib/layout";
import { useLibrary } from "@/lib/library";
import { C } from "@/lib/theme";

const GAP = 16;
/** Mỗi lần hiện 4 hàng (điện thoại 3 × 4 bài), vuốt gần tới cuối thì hiện thêm */
const ROWS = 4;
const NONE: OwnPending[] = [];
const openStore = () => router.push("/store");

/** Tab Tiếng Đức: người đã đăng nhập thấy thư viện của mình (thêm bài thì sang kho), khách thấy kho bài */
export default function GermanTab() {
  const { user, ready } = useAuth();
  return ready && !user ? <LessonStore tab /> : <LibraryScreen />;
}

function LibraryScreen() {
  const { width, tablet } = useLayout();
  const { t } = useI18n();
  const { lessons, all, ownLessons, ownStatus, progressOf, picksLeft, error, load } = useLibrary();
  const { user } = useAuth();
  const pending = ownStatus?.pending ?? NONE;
  useOwnPendingPoll(user?.id, pending, load);
  const [refreshing, setRefreshing] = useState(false);

  const pad = tablet ? 20 : 16;
  const gap = tablet ? GAP : 10;
  const columns = tablet && width >= 1000 ? 4 : 3;
  const cardWidth = Math.floor((width - pad * 2 - gap * (columns - 1)) / columns);
  const [pages, setPages] = useState(1);
  const mine = useMemo(() => orderForLibrary([...ownLessons, ...all.filter((l) => inLibrary(l, progressOf))], progressOf), [ownLessons, all, progressOf]);
  const shown = useMemo(() => mine.slice(0, pages * ROWS * columns), [mine, pages, columns]);

  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar />
      <FlatList
        key={columns}
        data={shown}
        onEndReached={() => shown.length < mine.length && setPages((n) => n + 1)}
        onEndReachedThreshold={0.5}
        numColumns={columns}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 120, gap: GAP }}
        columnWrapperStyle={{ gap }}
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
          <View style={{ gap: 14, paddingTop: tablet ? 20 : 12, paddingBottom: 8 }}>
            <PageHeader
              title={t("library.title")}
              right={<Button title={t("library.add")} variant="primary" icon={<SymbolView name="plus" size={15} tintColor={C.onAccent} weight="bold" />} onPress={openStore} />}
            />
            {picksLeft > 0 && (
              <Card style={{ width: "100%", gap: 10 }}>
                <Text accessibilityRole="header" style={{ color: C.text, fontFamily: DISPLAY, fontSize: 18, fontWeight: "800" }}>
                  {t("library.pickTitle", { n: picksLeft })}
                </Text>
                <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{t("library.pickNote")}</Text>
                <Button title={t("library.pickGo")} onPress={openStore} />
              </Card>
            )}
            {pending.length > 0 && (
              <Card style={{ width: "100%" }}>
                <OwnPendingList pending={pending} />
              </Card>
            )}
            <ErrorText>{error}</ErrorText>
          </View>
        }
        renderItem={({ item: l }) => {
          const p = progressOf.get(`/lesson/${l.id}`);
          return tablet ? <LessonCard l={l} width={cardWidth} p={p} /> : <LessonTile l={l} width={cardWidth} p={p} />;
        }}
        ListEmptyComponent={
          lessons || error ? (
            picksLeft > 0 || pending.length > 0 || error ? undefined : (
              <View style={{ alignItems: "center", gap: 10, paddingVertical: 40 }}>
                <Mascot size={104} animated bob />
                <Text style={[styles.muted, { textAlign: "center", fontSize: 15 }]}>{t("library.empty")}</Text>
              </View>
            )
          ) : (
            <ListLoader />
          )
        }
      />
    </SafeAreaView>
  );
}
