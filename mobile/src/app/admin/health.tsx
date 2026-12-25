import { overallHealth, type FeatureState, type HealthReport, type ProbeState } from "@shared/health-report";
import { Stack } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Section } from "@/components/SettingsList";
import { Text } from "@/components/Text";
import { Button, ErrorText, styles } from "@/components/ui";
import { MascotLoader } from "@/components/MascotLoader";
import { api } from "@/lib/api";
import { useAdminGuard } from "@/lib/admin";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C } from "@/lib/theme";

const icons: Record<FeatureState | ProbeState, SFSymbol> = {
  ok: "checkmark.circle.fill",
  weak: "exclamationmark.triangle.fill",
  limited: "exclamationmark.triangle.fill",
  down: "xmark.octagon.fill",
  bad: "xmark.octagon.fill",
  off: "minus.circle",
};
const colorOf = (s: FeatureState | ProbeState) => (s === "ok" ? C.okText : s === "off" ? C.muted : s === "weak" || s === "limited" ? C.amber : C.redText);

type AlignFailure = { id: number; title: string; reason: string; attempts: number; retrying: boolean };
type Reply = { report: HealthReport | null; alignFailed?: AlignFailure[] };

const divider = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: C.line });

/** Một nhóm key: dòng tóm tắt, bấm để xem từng key (nhóm có key lỗi mở sẵn) */
function KeyGroup({ group, index }: { group: HealthReport["groups"][number]; index: number }) {
  const { t } = useI18n();
  const ok = group.probes.filter((p) => p.state === "ok").length;
  const total = group.probes.length;
  const [open, setOpen] = useState(ok < total);
  return (
    <View style={divider(index)}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, opacity: pressed ? 0.6 : 1 })}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{group.name}</Text>
          <Text style={{ color: C.muted, fontSize: 12 }}>{group.model}</Text>
        </View>
        <Text style={{ color: ok === total ? C.okText : ok ? C.amber : C.redText, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          {ok}/{total}
        </Text>
        <SymbolView name={open ? "chevron.down" : "chevron.right"} size={13} tintColor={C.muted} />
      </Pressable>
      {open && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8 }}>
          {group.probes.map((p) => (
            <View key={p.n} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <SymbolView name={icons[p.state]} size={14} tintColor={colorOf(p.state)} />
              <Text style={{ width: 28, color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>#{p.n}</Text>
              <Text style={{ flex: 1, color: C.text, fontSize: 13, lineHeight: 18 }}>{p.note || t(`admin.health.${p.state}`)}</Text>
              <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>{(p.ms / 1000).toFixed(1)}s</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Admin: Sức khoẻ AI — gọi thử từng key / dịch vụ, cho biết chức năng nào đang chạy (giống /admin/health trên web) */
export default function HealthScreen() {
  const { isAdmin } = useAdminGuard();
  const { t, lang } = useI18n();
  const [report, setReport] = useState<HealthReport | null>();
  const [failed, setFailed] = useState<AlignFailure[]>([]);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (run: boolean) => {
    setError("");
    if (run) setBusy(true);
    try {
      const r = await api<Reply>("/admin/health", run ? { method: "POST", timeoutMs: 90_000 } : {});
      setReport(r.report);
      setFailed(r.alignFailed ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (run) setBusy(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải kết quả lần trước
    if (isAdmin) void load(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <View style={styles.screen} />;

  const retry = async () => {
    setRetrying(true);
    setError("");
    try {
      await api("/admin/align?retry=1", { method: "POST" });
      setFailed([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRetrying(false);
    }
  };

  const { state: overall, kind, n } = overallHealth(report?.features ?? [], failed.length);
  const headline = {
    down: t("admin.healthDown", { n }),
    weak: t("admin.healthWeak", { n }),
    align: t("admin.healthAlign", { n }),
    off: t("admin.healthOff", { n }),
    ok: t("admin.healthAllOk"),
  }[kind];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("admin.health") }} />
      <ScrollView
        style={{ width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 22 }}
      >
        <View style={{ gap: 12 }}>
          {report && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <SymbolView name={icons[overall]} size={26} tintColor={colorOf(overall)} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.text, fontSize: 17, fontWeight: "700" }}>{headline}</Text>
                <Text style={{ color: C.muted, fontSize: 13 }}>
                  {t("admin.healthAt", { time: new Date(report.at).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })}
                </Text>
              </View>
            </View>
          )}
          {report === null && <Text style={styles.muted}>{t("admin.healthNever")}</Text>}
          {report === undefined && !error && <MascotLoader />}
          <ErrorText>{error}</ErrorText>
          <Button title={t("admin.healthRun")} variant="primary" icon="arrow.clockwise" loading={busy} disabled={busy} onPress={() => void load(true)} />
          {busy && <Text style={styles.muted}>{t("admin.healthRunning")}</Text>}
        </View>

        {failed.length > 0 && (
          <View style={{ gap: 12 }}>
            <Section title={t("admin.healthAlignTitle", { n: failed.length })}>
              {failed.map((f, i) => (
                <View key={f.id} style={{ gap: 2, padding: 14, ...divider(i) }}>
                  <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>
                    #{f.id} {f.title}
                  </Text>
                  <Text style={{ color: C.muted, fontSize: 13 }}>
                    {t(f.retrying ? "admin.healthAlignWaiting" : "admin.healthAlignStopped", { n: f.attempts })} · {f.reason}
                  </Text>
                </View>
              ))}
            </Section>
            <Button title={t("retry")} icon="arrow.clockwise" loading={retrying} disabled={retrying} onPress={() => void retry()} />
          </View>
        )}

        {report && (
          <>
            <Section title={t("admin.healthFeatures")}>
              {report.features.map((f, i) => (
                <View key={f.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, ...divider(i) }}>
                  <SymbolView name={icons[f.state]} size={20} tintColor={colorOf(f.state)} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{f.name}</Text>
                    <Text style={{ color: C.muted, fontSize: 13, lineHeight: 17 }}>{f.note}</Text>
                  </View>
                  <Text style={{ color: colorOf(f.state), fontSize: 13, fontWeight: "700" }}>{t(`admin.health.${f.state}`)}</Text>
                </View>
              ))}
            </Section>
            <Section title={t("admin.healthKeys")} footer={t("admin.healthKeysNote")}>
              {report.groups.map((g, i) => (
                <KeyGroup key={`${g.id}-${report.at}`} group={g} index={i} />
              ))}
            </Section>
          </>
        )}
      </ScrollView>
    </View>
  );
}
