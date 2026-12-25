import { router, Stack, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { ExpIcon } from "@/components/Points";
import { Button, ErrorText, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api, type Activity, type Rate, type Stats } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { masteryMeta } from "@/lib/mastery";
import { C, R, STICKER, alpha, themed, isDark } from "@/lib/theme";
import type { Mastery } from "@shared/srs";
import { activityLevel, calendarGrid, milestones, todayKey, type MilestoneKey } from "@shared/milestones";

const CHART_H = 96;
/** Mức thành thạo có thứ tự → sắc độ 1 màu xanh (tối → sáng = thạo hơn); "Mới lưu" xám trung tính */
const MASTERY_FILL = themed((): Record<Mastery, string> =>
  isDark()
    ? { saved: C.border, learning: "#166534", active: "#16a34a", mastered: "#4ade80" }
    : { saved: "#e4e4e7", learning: "#86efac", active: "#16a34a", mastered: "#166534" },
);
const MASTERY_ORDER: Mastery[] = ["saved", "learning", "active", "mastered"];

const pct = (r: Rate) => (r.n ? `${Math.round((r.ok / r.n) * 100)}%` : "—");

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: R.lg, ...STICKER, padding: 16, gap: 12 }}>
      <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
      {children}
    </View>
  );
}

function Tile({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.card, borderRadius: R.lg, ...STICKER, paddingVertical: 14, paddingHorizontal: 12, gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {icon}
        <Text style={{ color: C.text, fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{value}</Text>
      </View>
      <Text style={{ color: C.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

/** 1 tỉ lệ nhớ: số lớn + "x/y lần ôn"; chưa có dữ liệu thì nói rõ */
function RateRow({ label, r }: { label: string; r: Rate }) {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
      <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>{label}</Text>
      <Text style={{ color: C.text, fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{pct(r)}</Text>
      <Text style={{ color: C.muted, fontSize: 12, minWidth: 80, textAlign: "right" }}>
        {r.n ? t("stats.ofReviews", { ok: r.ok, n: r.n }) : t("stats.noData")}
      </Text>
    </View>
  );
}

/** Số lần ôn mỗi ngày (14 ngày): 1 chuỗi → 1 màu, cột mảnh bo đỉnh, chạm cột để xem số của ngày đó */
function DaysChart({ days }: { days: Stats["days"] }) {
  const { t, lang } = useI18n();
  const [sel, setSel] = useState(days.length - 1); // mặc định: hôm nay
  const max = Math.max(1, ...days.map((d) => d.reviews));
  const label = (day: string) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "numeric" });
  };
  const cur = days[sel];
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: C.text, fontSize: 15 }}>
        <Text style={{ fontWeight: "800" }}>{t("stats.reviewsOn", { n: cur.reviews })}</Text>
        <Text style={{ color: C.muted }}> · {label(cur.day)}</Text>
      </Text>
      <View style={{ height: CHART_H, flexDirection: "row", alignItems: "flex-end", gap: 2, borderBottomWidth: 1, borderColor: C.border }}>
        {days.map((d, i) => (
          <Pressable
            key={d.day}
            onPress={() => setSel(i)}
            accessibilityRole="button"
            accessibilityLabel={`${label(d.day)}: ${t("stats.reviewsOn", { n: d.reviews })}`}
            style={{ flex: 1, height: "100%", justifyContent: "flex-end" }} // vùng chạm = cả cột cao, lớn hơn thanh
          >
            <View
              style={{
                height: d.reviews ? Math.max(3, (d.reviews / max) * CHART_H) : 0,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor: C.accent,
                opacity: i === sel ? 1 : 0.55,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: C.muted, fontSize: 11 }}>{label(days[0].day)}</Text>
        <Text style={{ color: C.muted, fontSize: 11 }}>{t("stats.today")}</Text>
      </View>
    </View>
  );
}

const WEEKS = 17; // ~4 tháng — vừa bề ngang điện thoại (ô co theo cột, không phải cuộn)
/** Mức 0–4 → màu ô: nền thẻ phụ → xanh đậm dần (như .progress-cal-cell của web) */
const LEVEL_FILL = (l: number) => (l === 0 ? C.card2 : alpha(C.accent, [0, 0.25, 0.5, 0.75, 1][l]));

/** Lịch các ngày đã học kiểu GitHub: mỗi cột 1 tuần (Thứ Hai → Chủ Nhật); chạm ô để xem ngày đó học gì */
function StudyCalendar({ a }: { a: Activity }) {
  const { t, lang } = useI18n();
  const today = todayKey();
  const byDay = useMemo(() => new Map(a.calendar.map((d) => [d.day, d])), [a.calendar]);
  const grid = useMemo(() => calendarGrid(today, WEEKS), [today]);
  const [sel, setSel] = useState(today);
  const label = (day: string) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "numeric" });
  };
  const detail = (day: string) => {
    const x = byDay.get(day);
    if (!x) return t("stats.dayNone");
    return (
      [
        x.exp > 0 && t("stats.dayExp", { n: x.exp }),
        x.reviews > 0 && t("stats.dayReviews", { n: x.reviews }),
        (x.spoken ?? 0) > 0 && t("stats.daySpoken", { n: x.spoken! }),
      ]
        .filter(Boolean)
        .join(" · ") || "✓"
    );
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: C.text, fontSize: 15 }}>
        <Text style={{ fontWeight: "800" }}>{detail(sel)}</Text>
        <Text style={{ color: C.muted }}> · {label(sel)}</Text>
      </Text>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {grid.map((week, w) => (
          <View key={w} style={{ flex: 1, gap: 3 }}>
            {week.map((day, k) =>
              day ? (
                <Pressable
                  key={k}
                  onPress={() => setSel(day)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label(day)}: ${detail(day)}`}
                  style={{
                    aspectRatio: 1,
                    borderRadius: 3,
                    backgroundColor: LEVEL_FILL(
                      byDay.has(day) ? (Math.max(1, activityLevel(byDay.get(day)!.exp, byDay.get(day)!.reviews, byDay.get(day)!.spoken ?? 0)) as 1 | 2 | 3 | 4) : 0,
                    ),
                    borderWidth: day === sel ? 1.5 : 0,
                    borderColor: C.text,
                  }}
                />
              ) : (
                <View key={k} style={{ aspectRatio: 1 }} />
              ),
            )}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ flex: 1, color: C.muted, fontSize: 12 }}>{t("stats.calendarSummary", { d: a.activeDays, b: a.bestStreak })}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={{ color: C.muted, fontSize: 11 }}>{t("stats.less")}</Text>
          {[0, 1, 2, 3, 4].map((l) => (
            <View key={l} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: LEVEL_FILL(l) }} />
          ))}
          <Text style={{ color: C.muted, fontSize: 11 }}>{t("stats.more")}</Text>
        </View>
      </View>
    </View>
  );
}

const MS_ICON: Record<MilestoneKey, string> = { sentences: "✍️", words: "⌨️", mastered: "📗", streak: "🔥" };

/** Cột mốc: mốc cao nhất đã đạt + thanh tiến độ tới mốc kế tiếp (cùng dãy mốc với web — src/lib/milestones.ts) */
function Milestones({ values }: { values: Record<MilestoneKey, number> }) {
  const { t } = useI18n();
  const n = (x: number) => x.toLocaleString("vi-VN");
  return (
    <View style={{ gap: 14 }}>
      {milestones(values).map((m) => (
        <View key={m.key} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: m.reached ? C.goldSoft : C.card2,
              opacity: m.reached ? 1 : 0.6,
            }}
          >
            <Text style={{ fontSize: 16 }}>{MS_ICON[m.key]}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
              <Text style={{ flex: 1, color: C.text, fontSize: 14, fontWeight: "700" }} numberOfLines={1}>
                {m.reached ? `${n(m.reached)} ${t(`ms.unit.${m.key}`)}` : t(`ms.${m.key}`)}
                {m.reached > 0 && <Text style={{ color: C.muted, fontWeight: "400" }}> · {t(`ms.${m.key}`)}</Text>}
              </Text>
              <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
                {m.next === null ? t("stats.msAll") : `${n(m.value)}/${n(m.next)}`}
              </Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: C.card2, overflow: "hidden" }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: m.percent }}>
              <View style={{ width: `${m.percent}%`, height: "100%", borderRadius: 3, backgroundColor: C.accent }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Phân bố mức thành thạo: 1 thanh xếp chồng + danh sách có nhãn và số (không chỉ dựa vào màu) */
function MasteryBar({ m }: { m: Stats["mastery"] }) {
  const { t } = useI18n();
  const total = MASTERY_ORDER.reduce((s, k) => s + m[k], 0);
  if (!total) return <Text style={{ color: C.muted, fontSize: 15 }}>{t("stats.noData")}</Text>;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ height: 12, flexDirection: "row", gap: 2, borderRadius: 6, overflow: "hidden" }}>
        {MASTERY_ORDER.filter((k) => m[k]).map((k) => (
          <View key={k} style={{ flex: m[k], backgroundColor: MASTERY_FILL[k] }} />
        ))}
      </View>
      {MASTERY_ORDER.map((k) => (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: MASTERY_FILL[k] }} />
          <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>{masteryMeta(k, t).label}</Text>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{m[k]}</Text>
        </View>
      ))}
      <Text style={{ color: C.muted, fontSize: 12, lineHeight: 17 }}>{t("stats.masteryNote")}</Text>
    </View>
  );
}

/** Thống kê học tập — mọi số liệu tính trên server từ lịch sử ôn thật (review_events, sổ từ vựng) */
export default function StatsScreen() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [prevUid, setPrevUid] = useState(user?.id ?? null);
  if (prevUid !== (user?.id ?? null)) {
    setPrevUid(user?.id ?? null);
    setStats(null);
    setError("");
  }

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setError("");
      setStats(await api<Stats>(`/stats?tz=${new Date().getTimezoneOffset()}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [user]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu lần đầu
    if (user) load();
  }, [user, load]);

  const s = stats;
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("stats.title") }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center", padding: 16, gap: 12, paddingBottom: 48 }}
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
      >
        <ErrorText>{error}</ErrorText>
        {!user ? (
          <View style={{ backgroundColor: C.card, borderRadius: R.lg, ...STICKER, padding: 18, gap: 12 }}>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: "700", lineHeight: 21 }}>{t("stats.guestTitle")}</Text>
            <Button title={t("login")} variant="primary" onPress={() => router.push("/login")} />
          </View>
        ) : (
          !s &&
          (!error ? (
            <MascotLoader style={{ marginTop: 40 }} />
          ) : (
            <Button title={t("retry")} onPress={load} />
          ))
        )}
        {user && s && (
          <>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Tile label={t("stats.streak")} value={`${s.streak}`} />
              <Tile label={t("stats.due")} value={`${s.dueToday}`} />
            </View>
            {(s.finished != null || s.sentences != null) && (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {s.finished != null && (
                  <Pressable
                    onPress={() => router.push("/finished" as Href)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t("finished.title")}: ${s.finished}`}
                    style={({ pressed }) => ({ flex: 1, flexDirection: "row", opacity: pressed ? 0.7 : 1 })}
                  >
                    <Tile label={t("stats.finished")} value={`${s.finished}`} />
                  </Pressable>
                )}
                {s.sentences != null && <Tile label={t("stats.sentences")} value={`${s.sentences}`} />}
              </View>
            )}
            {s.points && (
              <Tile
                icon={<ExpIcon size={24} />}
                value={s.points.total.toLocaleString("vi-VN")}
                label={`${t("stats.points")}${s.points.today ? ` · ${t("stats.pointsToday", { n: s.points.today > 0 ? `+${s.points.today}` : `−${-s.points.today}` })}` : ""}`}
              />
            )}

            {s.activity && (
              <>
                <Card title={t("stats.calendarTitle")}>
                  <StudyCalendar a={s.activity} />
                </Card>
                <Card title={t("stats.milestonesTitle")}>
                  <Milestones
                    values={{ sentences: s.sentences ?? 0, words: s.activity.typedWords, mastered: s.mastery.mastered, streak: s.activity.bestStreak }}
                  />
                </Card>
              </>
            )}

            <Card title={t("stats.recallTitle")}>
              <RateRow label={t("stats.all")} r={s.recall30} />
            </Card>

            <Card title={t("stats.retentionTitle")}>
              <RateRow label={t("stats.after7")} r={s.retention7} />
              <RateRow label={t("stats.after30")} r={s.retention30} />
              <Text style={{ color: C.muted, fontSize: 12, lineHeight: 17 }}>{t("stats.retentionNote")}</Text>
            </Card>

            <Card title={t("stats.daysTitle")}>
              <DaysChart days={s.days} />
            </Card>

            <Card title={t("stats.masteryTitle")}>
              <MasteryBar m={s.mastery} />
            </Card>


            {s.forgotten.length > 0 && (
              <Card title={t("stats.forgottenTitle")}>
                {s.forgotten.map((f) => (
                  <View key={f.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ flex: 1, color: C.text, fontSize: 15 }} numberOfLines={2}>
                      {f.word}
                      {!!f.meaning && <Text style={{ color: C.muted }}> — {f.meaning}</Text>}
                    </Text>
                    <Text style={{ color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>{t("stats.lapses", { n: f.lapses })}</Text>
                  </View>
                ))}
              </Card>
            )}

            <Card title={t("stats.continueTitle")}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button title={t("stats.goDictation")} variant="primary" onPress={() => router.push("/")} style={{ flexGrow: 1 }} />
                <Button title={t("stats.goReview")} onPress={() => router.push("/review")} style={{ flexGrow: 1 }} />
                <Button title={t("stats.goLaixe")} onPress={() => router.push("/laixe")} style={{ flexGrow: 1 }} />
                <Button title={t("stats.goLid")} onPress={() => router.push("/lid")} style={{ flexGrow: 1 }} />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}
