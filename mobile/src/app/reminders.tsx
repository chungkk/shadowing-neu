import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import type { SFSymbol } from "expo-symbols";
import { Alert, Linking, ScrollView, Switch, View } from "react-native";
import { Row, Section } from "@/components/SettingsList";
import { Segmented, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import {
  DAILY_HOURS,
  DEFAULT_DAILY,
  ensurePermission,
  loadDailyPrefs,
  saveDailyPrefs,
  syncDailyReminder,
  type DailyPrefs,
} from "@/lib/reminders";
import { toggleReminderMute, useReminderMutes, type ReminderSection } from "@/lib/reminderPrefs";

const hh =(h: number) => `${String(h).padStart(2, "0")}:00`;

/** Nhắc học hằng ngày (thông báo cục bộ): bật/tắt · giờ · từng phần (Tiếng Đức · Lái xe · LiD). Mở từ Cài đặt. */
export default function RemindersScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const mutes = useReminderMutes(uid);
  const [p, setP] = useState<DailyPrefs | null>(null);
  useEffect(() => {
    loadDailyPrefs().then(setP);
  }, []);

  const apply = async (next: DailyPrefs) => {
    setP(next);
    await saveDailyPrefs(next);
    await syncDailyReminder(true);
  };
  const toggle = async (on: boolean) => {
    if (on && !(await ensurePermission())) {
      Alert.alert(t("remind.deniedTitle"), t("remind.deniedBody"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("dialog.openSettings"), onPress: () => Linking.openSettings().catch(() => {}) },
      ]);
      return;
    }
    await apply({ ...(p ?? DEFAULT_DAILY), on });
  };
  const toggleSection = async (sec: ReminderSection) => {
    await toggleReminderMute(sec, uid);
    void syncDailyReminder(true);
  };
  const sections: [ReminderSection, string, SFSymbol][] = [
    ["de", t("remind.secDeutsch"), "book"],
    ["laixe", t("remind.secLaixe"), "car"],
    ["lid", t("remind.secLid"), "building.columns"],
  ];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("remind.section") }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 24, paddingBottom: 48 }}
      >
        {p && (
          <>
            <Section footer={t("remind.footer")}>
              <Row
                first
                icon="bell"
                title={t("remind.toggle")}
                chevron={false}
                trailing={<Switch value={p.on} onValueChange={toggle} accessibilityLabel={t("remind.toggle")} style={{ alignSelf: "center" }} />}
              />
              {p.on && (
                <Row
                  icon="clock"
                  title={t("remind.time")}
                  chevron={false}
                  trailing={
                    <Segmented
                      shrink
                      options={DAILY_HOURS.map((h) => [String(h), hh(h)] as const)}
                      value={String(p.hour)}
                      onChange={(v) => apply({ ...p, hour: Number(v), minute: 0 })}
                    />
                  }
                />
              )}
            </Section>
            {p.on && (
              <Section title={t("remind.sections")}>
                {sections.map(([sec, label, icon], i) => (
                  <Row
                    key={sec}
                    first={i === 0}
                    icon={icon}
                    title={label}
                    chevron={false}
                    trailing={<Switch value={!mutes[sec]} onValueChange={() => void toggleSection(sec)} accessibilityLabel={label} style={{ alignSelf: "center" }} />}
                  />
                ))}
              </Section>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
