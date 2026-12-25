import { LESSON_PRICE } from "@shared/lesson-lock";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/Text";
import { ActionSheetModal, ErrorText, LevelBadge, Segmented, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api, type LessonSummary } from "@/lib/api";
import { useAdminGuard } from "@/lib/admin";
import { confirmDestructive, showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C } from "@/lib/theme";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
type Filter = "all" | "published" | "draft" | "noDict";
const isFilter = (v: unknown): v is Filter => v === "all" || v === "published" || v === "draft" || v === "noDict";

/** Chip lọc trình độ (cuộn ngang) */
function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 12, height: 32, justifyContent: "center", borderRadius: 16, borderWidth: 1, borderColor: on ? C.text : C.border, backgroundColor: on ? C.text : C.card }}
    >
      <Text style={{ color: on ? C.background : C.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

/** Admin: mọi bài học (cả nháp) — tìm, lọc, đăng / ẩn, bật / tắt Chính tả, xoá (giống /admin/lessons trên web) */
export default function AdminLessonsScreen() {
  const { isAdmin } = useAdminGuard();
  const { t } = useI18n();
  const params = useLocalSearchParams<{ f?: string; lv?: string }>();
  const [lessons, setLessons] = useState<LessonSummary[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>(isFilter(params.f) ? params.f : "all");
  const [level, setLevel] = useState<string | null>(params.lv && LEVELS.includes(params.lv) ? params.lv : null);
  const [refreshing, setRefreshing] = useState(false);
  const [menuFor, setMenuFor] = useState<LessonSummary | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setLessons((await api<{ lessons: LessonSummary[] }>("/lessons?podcast=1")).lessons);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    if (isAdmin) load();
  }, [isAdmin, load]);

  // Bài của chính người dùng (ownerId) không thuộc thư viện chung — như trang web
  const library = useMemo(() => (lessons ?? []).filter((l) => !l.ownerId), [lessons]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return library
      .filter((l) => {
        if (filter === "published" && !l.published) return false;
        if (filter === "draft" && l.published) return false;
        if (filter === "noDict" && (!l.published || l.dictation)) return false;
        if (level && l.level !== level) return false;
        return !s || l.title.toLowerCase().includes(s) || (l.channel ?? "").toLowerCase().includes(s);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [library, q, filter, level]);

  if (!isAdmin) return <View style={styles.screen} />;

  const draftCount = library.filter((l) => !l.published).length;
  const patch = (l: LessonSummary, body: Partial<Pick<LessonSummary, "published" | "dictation" | "open">>) => {
    setLessons((list) => list?.map((x) => (x.id === l.id ? { ...x, ...body } : x)) ?? null); // đổi ngay, lỗi thì trả lại
    api(`/lessons/${l.id}`, { method: "PATCH", body }).catch((e: Error) => {
      setLessons((list) => list?.map((x) => (x.id === l.id ? l : x)) ?? null);
      showError(e);
    });
  };
  const remove = (l: LessonSummary) =>
    confirmDestructive(t("admin.deleteLessonConfirm"), t("admin.deleteLessonBody", { title: l.title }), t("delete"), () =>
      api(`/lessons/${l.id}`, { method: "DELETE" }).then(
        () => setLessons((list) => list?.filter((x) => x.id !== l.id) ?? null),
        (e: Error) => showError(e),
      ),
    );
  // Đợi khay chọn đóng hẳn rồi mới mở hộp thoại / màn kế tiếp
  const afterMenu = (fn: () => void) => () => setTimeout(fn, Platform.OS === "ios" ? 350 : 0);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("admin.lessons") }} />
      <FlatList
        data={shown}
        keyExtractor={(l) => String(l.id)}
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        keyboardDismissMode="on-drag"
        initialNumToRender={20}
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
          <View style={{ gap: 10, marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.card2 }}>
              <SymbolView name="magnifyingglass" size={16} tintColor={C.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={t("admin.searchLessons")}
                placeholderTextColor={C.muted}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={{ flex: 1, color: C.text, fontSize: 16, height: "100%" }}
              />
            </View>
            <Segmented
              shrink
              options={[
                ["all", `${t("lessons.all")} · ${library.length}`],
                ["published", t("admin.fPublished")],
                ["draft", `${t("admin.fDraft")} · ${draftCount}`],
                ["noDict", t("admin.fNoDict")],
              ]}
              value={filter}
              onChange={setFilter}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip label={t("admin.allLevels")} on={!level} onPress={() => setLevel(null)} />
              {LEVELS.map((lv) => (
                <Chip key={lv} label={lv} on={level === lv} onPress={() => setLevel(level === lv ? null : lv)} />
              ))}
            </ScrollView>
            {lessons && <Text style={styles.muted}>{shown.length} / {library.length}</Text>}
            <ErrorText>{error}</ErrorText>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.line }} />}
        renderItem={({ item: l }) => (
          <Pressable
            onPress={() => setMenuFor(l)}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}
          >
            <LevelBadge level={l.level} style={{ width: 42, alignItems: "center" }} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }} numberOfLines={2}>
                {l.title}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {!l.published && (
                  <Text style={{ color: C.amber, fontSize: 11, fontWeight: "800", borderWidth: 1, borderColor: C.amber, borderRadius: 6, paddingHorizontal: 5, overflow: "hidden" }}>
                    {t("admin.draftBadge")}
                  </Text>
                )}
                {l.open === false && <SymbolView name="lock.fill" size={12} tintColor={C.muted} />}
                {l.audioUrl ? <SymbolView name="headphones" size={12} tintColor={C.muted} /> : null}
                {!l.dictation && <SymbolView name="pencil.slash" size={12} tintColor={C.muted} />}
                <Text style={[styles.muted, { fontSize: 13, flexShrink: 1 }]} numberOfLines={1}>
                  {[l.channel, t("sentences", { n: l.sentenceCount ?? l.segmentCount })].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </View>
            <SymbolView name="ellipsis" size={15} tintColor={C.muted} />
          </Pressable>
        )}
        ListEmptyComponent={
          lessons ? (
            <Text style={[styles.muted, { textAlign: "center", marginTop: 24 }]}>{t("admin.noLessons")}</Text>
          ) : error ? undefined : (
            <MascotLoader style={{ marginTop: 24 }} />
          )
        }
      />
      <ActionSheetModal
        visible={!!menuFor}
        title={menuFor?.title}
        message={menuFor ? (menuFor.published ? t("admin.isPublished") : t("admin.isDraft")) : undefined}
        onClose={() => setMenuFor(null)}
        options={
          menuFor
            ? [
                { label: t("admin.openLesson"), icon: "play.circle", onPress: afterMenu(() => router.push(`/lesson/${menuFor.id}`)) },
                {
                  label: menuFor.published ? t("admin.unpublish") : t("admin.publish"),
                  icon: menuFor.published ? "eye.slash" : "eye",
                  onPress: () => patch(menuFor, { published: !menuFor.published }),
                },
                {
                  label: menuFor.open === false ? t("admin.lessonOpen") : t("admin.lessonLock", { price: LESSON_PRICE }),
                  icon: menuFor.open === false ? "lock.open" : "lock",
                  onPress: () => patch(menuFor, { open: menuFor.open === false }),
                },
                {
                  label: menuFor.dictation ? t("admin.dictOff") : t("admin.dictOn"),
                  icon: menuFor.dictation ? "pencil.slash" : "pencil",
                  onPress: () => patch(menuFor, { dictation: !menuFor.dictation }),
                },
                { label: t("admin.deleteLesson"), icon: "trash", destructive: true, onPress: afterMenu(() => remove(menuFor)) },
              ]
            : []
        }
      />
    </View>
  );
}
