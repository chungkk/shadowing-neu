import { Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { ErrorText, Segmented, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api } from "@/lib/api";
import { sqlDate, useAdminGuard, type AdminFeedback, type FeedbackKind } from "@/lib/admin";
import { confirmDestructive, showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C, R, STICKER, alpha } from "@/lib/theme";

const KINDS: FeedbackKind[] = ["bug", "idea", "content", "other"];
type Status = "open" | "resolved" | "all";

/** Chip lọc nhỏ (cuộn ngang) */
function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        paddingHorizontal: 12,
        height: 32,
        justifyContent: "center",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: on ? C.text : C.border,
        backgroundColor: on ? C.text : C.card,
      }}
    >
      <Text style={{ color: on ? C.background : C.text, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

/** Admin: Góp ý & Báo lỗi — lọc theo trạng thái / loại, đánh dấu đã xử lý, trả lời qua email, xoá (giống /admin/feedback trên web) */
export default function FeedbackScreen() {
  const { isAdmin } = useAdminGuard();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<AdminFeedback[] | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>("open");
  const [kind, setKind] = useState<FeedbackKind | "all">("all");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError("");
      setItems((await api<{ feedback: AdminFeedback[] }>("/admin/feedback")).feedback);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    if (isAdmin) load();
  }, [isAdmin, load]);

  const shown = useMemo(
    () => (items ?? []).filter((f) => (status === "all" || f.status === status) && (kind === "all" || f.kind === kind)),
    [items, status, kind],
  );

  if (!isAdmin) return <View style={styles.screen} />;

  const openCount = (items ?? []).filter((f) => f.status === "open").length;
  const kindColor = (k: FeedbackKind) => (k === "bug" ? C.redText : k === "content" ? C.amber : k === "idea" ? C.link : C.muted);

  const toggle = async (f: AdminFeedback) => {
    const next = f.status === "open" ? "resolved" : "open";
    setBusy(f.id);
    try {
      await api(`/admin/feedback/${f.id}`, { method: "PATCH", body: { status: next } });
      setItems((list) => list?.map((x) => (x.id === f.id ? { ...x, status: next } : x)) ?? null);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = (f: AdminFeedback) =>
    confirmDestructive(t("admin.deleteFeedbackConfirm"), t("admin.deleteFeedbackSub"), t("delete"), () =>
      api(`/admin/feedback/${f.id}`, { method: "DELETE" }).then(
        () => setItems((list) => list?.filter((x) => x.id !== f.id) ?? null),
        (e: Error) => showError(e),
      ),
    );

  const reply = (f: AdminFeedback) =>
    Linking.openURL(`mailto:${f.email}?subject=${encodeURIComponent(`[HalloVN] #${f.id}`)}`).catch((e) => showError(e));

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("admin.feedback") }} />
      <FlatList
        data={shown}
        keyExtractor={(f) => String(f.id)}
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 12 }}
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
          <View style={{ gap: 10 }}>
            <Segmented
              options={[
                ["open", `${t("admin.fbOpen")} · ${openCount}`],
                ["resolved", `${t("admin.fbResolved")} · ${(items?.length ?? 0) - openCount}`],
                ["all", t("lessons.all")],
              ]}
              value={status}
              onChange={setStatus}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Chip label={t("admin.kindAll")} on={kind === "all"} onPress={() => setKind("all")} />
              {KINDS.map((k) => (
                <Chip key={k} label={t(`admin.kind.${k}`)} on={kind === k} onPress={() => setKind(k)} />
              ))}
            </ScrollView>
            <ErrorText>{error}</ErrorText>
          </View>
        }
        renderItem={({ item: f }) => (
          <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, padding: 14, gap: 8, opacity: f.status === "resolved" ? 0.7 : 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text
                style={{
                  color: kindColor(f.kind),
                  backgroundColor: alpha(kindColor(f.kind), 0.12),
                  fontSize: 12,
                  fontWeight: "800",
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 6,
                  overflow: "hidden",
                }}
              >
                {t(`admin.kind.${f.kind}`)}
              </Text>
              {f.status === "resolved" && <SymbolView name="checkmark.circle.fill" size={14} tintColor={C.okText} />}
              <Text style={{ color: C.text, fontSize: 14, fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>
                {f.userName ?? t("admin.guest")}
              </Text>
              <Text style={{ marginLeft: "auto", color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
                #{f.id} · {sqlDate(f.createdAt).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
            <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }} selectable>
              {f.message}
            </Text>
            {(!!f.device || !!f.email) && (
              <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={2} selectable>
                {[f.email, f.device].filter(Boolean).join(" · ")}
              </Text>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 2 }}>
              <Pressable
                onPress={() => toggle(f)}
                disabled={busy === f.id}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  height: 34,
                  paddingHorizontal: 12,
                  borderRadius: 17,
                  backgroundColor: f.status === "open" ? C.accentSoft : C.card2,
                  opacity: pressed || busy === f.id ? 0.6 : 1,
                })}
              >
                {busy === f.id ? (
                  <ActivityIndicator size="small" color={C.accentText} />
                ) : (
                  <SymbolView name={f.status === "open" ? "checkmark" : "arrow.uturn.backward"} size={13} tintColor={f.status === "open" ? C.accentText : C.text} weight="bold" />
                )}
                <Text style={{ color: f.status === "open" ? C.accentText : C.text, fontSize: 13, fontWeight: "700" }}>
                  {f.status === "open" ? t("admin.markResolved") : t("admin.reopen")}
                </Text>
              </Pressable>
              {!!f.email && (
                <Pressable
                  onPress={() => reply(f)}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: C.card2, opacity: pressed ? 0.6 : 1 })}
                >
                  <SymbolView name="envelope" size={13} tintColor={C.text} />
                  <Text style={{ color: C.text, fontSize: 13, fontWeight: "700" }}>{t("admin.replyEmail")}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => remove(f)} hitSlop={8} accessibilityLabel={t("delete")} style={{ marginLeft: "auto", padding: 6 }}>
                <SymbolView name="trash" size={16} tintColor={C.redText} />
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          items ? (
            <Text style={[styles.muted, { textAlign: "center", marginTop: 24 }]}>{t("admin.noFeedback")}</Text>
          ) : error ? undefined : (
            <MascotLoader style={{ marginTop: 24 }} />
          )
        }
      />
    </View>
  );
}
