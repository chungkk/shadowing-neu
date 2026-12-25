import { router, Stack, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { Row, Section } from "@/components/SettingsList";
import { ErrorText, LevelBadge, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api, API_URL } from "@/lib/api";
import { useAdminGuard, type AdminActivityDay, type AdminStats } from "@/lib/admin";
import { showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C, R, STICKER, alpha } from "@/lib/theme";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const pct = (ok: number, n: number) => (n ? `${Math.round((ok / n) * 100)}%` : "—");

/** Thẻ KPI: nhãn nhỏ · số lớn · một dòng phụ — bấm để vào mục tương ứng */
function Kpi({ label, value, sub, tone, onPress }: { label: string; value: string; sub: string; tone?: "red" | "ok"; onPress?: () => void }) {
  const color = tone === "red" ? C.redText : tone === "ok" ? C.okText : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => ({
        flexBasis: "47%",
        flexGrow: 1,
        backgroundColor: C.card,
        ...STICKER,
        borderRadius: R.lg,
        padding: 14,
        gap: 4,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }} numberOfLines={1}>
        {label}
      </Text>
      <Text style={{ color, fontSize: 26, fontWeight: "800", fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={{ color: C.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={2}>
        {sub}
      </Text>
    </Pressable>
  );
}

/** Biểu đồ cột mini: tổng lượt học mỗi ngày (UTC), cột hôm nay tô đậm */
function ActivityBars({ days }: { days: AdminActivityDay[] }) {
  const max = Math.max(1, ...days.map((d) => d.total));
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, height: 72 }} accessibilityRole="image">
      {days.map((d, i) => (
        <View key={d.day} style={{ flex: 1, height: "100%", justifyContent: "flex-end" }}>
          <View
            style={{
              height: `${Math.max(d.total ? 6 : 2, Math.round((d.total / max) * 100))}%`,
              borderRadius: 3,
              backgroundColor: i === days.length - 1 ? C.accent : alpha(C.accent, d.total ? 0.45 : 0.15),
            }}
          />
        </View>
      ))}
    </View>
  );
}

type Todo = { id: string; icon: SFSymbol; tone: string; title: string; sub: string; href: Href };

/** Admin: Bảng điều khiển — số liệu chính, việc cần xử lý, lối vào các mục quản lý (giống /admin trên web) */
export default function AdminDashboard() {
  const { isAdmin } = useAdminGuard();
  const { t, lang } = useI18n();
  const [data, setData] = useState<{ stats: AdminStats; days: AdminActivityDay[] } | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await api<{ stats: AdminStats; days: AdminActivityDay[] }>("/admin/overview"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // Tải lại mỗi lần quay về màn này (vừa xử lý góp ý / đăng bài ở màn con)
  useFocusEffect(
    useCallback(() => {
      if (isAdmin) void load();
    }, [isAdmin, load]),
  );

  if (!isAdmin) return <View style={styles.screen} />;

  const fmt = (n: number) => n.toLocaleString(lang);
  const s = data?.stats;

  const todos: Todo[] = [];
  if (s && s.feedback.open > 0)
    todos.push({
      id: "fb",
      icon: "exclamationmark.bubble.fill",
      tone: s.feedback.bugOpen > 0 ? C.redText : C.amber,
      title: t("admin.todoFeedback", { n: fmt(s.feedback.open) }),
      sub: s.feedback.bugOpen > 0 ? t("admin.todoBugs", { n: fmt(s.feedback.bugOpen) }) : t("admin.todoFeedbackSub"),
      href: "/admin/feedback",
    });
  if (s && s.lessons.draft > 0)
    todos.push({
      id: "draft",
      icon: "doc.badge.ellipsis",
      tone: C.amber,
      title: t("admin.todoDrafts", { n: fmt(s.lessons.draft) }),
      sub: t("admin.todoDraftsSub"),
      href: { pathname: "/admin/lessons", params: { f: "draft" } },
    });
  if (s && s.users.unverified > 0)
    todos.push({
      id: "unverified",
      icon: "envelope.badge",
      tone: C.link,
      title: t("admin.todoUnverified", { n: fmt(s.users.unverified) }),
      sub: t("admin.todoUnverifiedSub"),
      href: "/admin/users",
    });

  const days = data?.days ?? [];
  const daysTotal = days.reduce((a, d) => a + d.total, 0);
  const levelMax = Math.max(1, ...LEVELS.map((lv) => s?.lessons.byLevel[lv] ?? 0));

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("admin.section") }} />
      <ScrollView
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 22 }}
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
      >
        <ErrorText>{error}</ErrorText>
        {!s ? (
          !error && <MascotLoader style={{ marginTop: 24 }} />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Kpi
                label={t("admin.kpiUsers")}
                value={fmt(s.users.total)}
                sub={t("admin.kpiUsersSub", { n: fmt(s.users.new7), a: fmt(s.users.active7) })}
                onPress={() => router.push("/admin/users")}
              />
              <Kpi
                label={t("admin.kpiLessons")}
                value={fmt(s.lessons.published)}
                sub={t("admin.kpiLessonsSub", { total: fmt(s.lessons.total), d: fmt(s.lessons.dictation) })}
                onPress={() => router.push("/admin/lessons")}
              />
              <Kpi
                label={t("admin.kpiExams")}
                value={fmt(s.quizzes.exams30)}
                sub={t("admin.kpiExamsSub", {
                  p: pct(s.quizzes.passed30, s.quizzes.exams30),
                  l: pct(s.quizzes.laixePassed, s.quizzes.laixeExams),
                  d: pct(s.quizzes.lidPassed, s.quizzes.lidExams),
                })}
              />
              <Kpi
                label={t("admin.kpiFeedback")}
                value={fmt(s.feedback.open)}
                tone={s.feedback.open > 0 ? "red" : "ok"}
                sub={t("admin.kpiFeedbackSub", { n: fmt(s.feedback.total) })}
                onPress={() => router.push("/admin/feedback")}
              />
            </View>

            <Section title={t("admin.todo")}>
              {todos.length ? (
                todos.map((item, i) => (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(item.href)}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: C.line,
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <SymbolView name={item.icon} size={20} tintColor={item.tone} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{item.title}</Text>
                      <Text style={{ color: C.muted, fontSize: 13, lineHeight: 17 }}>{item.sub}</Text>
                    </View>
                    <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
                  </Pressable>
                ))
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
                  <SymbolView name="checkmark.circle.fill" size={22} tintColor={C.okText} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{t("admin.allClear")}</Text>
                    <Text style={{ color: C.muted, fontSize: 13 }}>{t("admin.allClearSub")}</Text>
                  </View>
                </View>
              )}
            </Section>

            <View style={[styles.card, { gap: 10 }]}>
              <View style={{ gap: 2 }}>
                <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{t("admin.activity")}</Text>
                <Text style={styles.muted}>{t("admin.activitySub", { n: fmt(daysTotal), v: fmt(s.learning.vocabTotal) })}</Text>
              </View>
              <ActivityBars days={days} />
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 4 }} />
              {LEVELS.map((lv) => {
                const n = s.lessons.byLevel[lv] ?? 0;
                return (
                  <Pressable
                    key={lv}
                    onPress={() => router.push({ pathname: "/admin/lessons", params: { lv } })}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.6 : 1 })}
                  >
                    <LevelBadge level={lv} style={{ width: 42, alignItems: "center" }} />
                    <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: C.card2, overflow: "hidden" }}>
                      <View style={{ width: `${n ? Math.max(4, Math.round((n / levelMax) * 100)) : 0}%`, height: "100%", borderRadius: 4, backgroundColor: C.accent }} />
                    </View>
                    <Text style={{ width: 36, textAlign: "right", color: C.text, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{fmt(n)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <Section title={t("admin.manage")}>
          <Row
            first
            icon="headphones"
            title={t("admin.podcastPost")}
            subtitle={t("admin.podcastPostSub")}
            onPress={() => router.push("/admin/podcasts")}
          />
          <Row
            icon="play.rectangle.on.rectangle"
            title={t("admin.lessons")}
            value={s ? fmt(s.lessons.total) : undefined}
            onPress={() => router.push("/admin/lessons")}
          />
          <Row
            icon="exclamationmark.bubble"
            title={t("admin.feedback")}
            value={s && s.feedback.open > 0 ? fmt(s.feedback.open) : undefined}
            valueColor={C.redText}
            onPress={() => router.push("/admin/feedback")}
          />
          <Row icon="person.2" title={t("admin.users")} value={s ? fmt(s.users.total) : undefined} onPress={() => router.push("/admin/users")} />
          <Row icon="waveform.path.ecg" title={t("admin.health")} subtitle={t("admin.healthSub")} onPress={() => router.push("/admin/health")} />
          <Row
            icon="safari"
            title={t("admin.openWeb")}
            subtitle={t("admin.openWebSub")}
            external
            onPress={() =>
              WebBrowser.openBrowserAsync(`${API_URL}/admin`, {
                controlsColor: C.accentText,
                toolbarColor: C.background,
                presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
              }).catch((e) => showError(e))
            }
          />
        </Section>
      </ScrollView>
    </View>
  );
}
