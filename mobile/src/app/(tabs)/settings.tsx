import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import Constants from "expo-constants";
import {
  Alert,
  KeyboardAvoidingView,
  LayoutAnimation,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Switch,
  View,
} from "react-native";
import { DISPLAY, Text } from "@/components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { Segmented, styles } from "@/components/ui";
import { AuthForm } from "@/components/AuthForm";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Row, Section } from "@/components/SettingsList";
import { api, API_URL, type Stats, type User } from "@/lib/api";
import { BrandBar } from "@/components/Brand";
import { useSwitchTheme } from "@/components/ThemeRoot";
import { useAuth } from "@/lib/auth";
import { openLegal } from "@/lib/legal";
import { C, R, STICKER, useScheme, useThemePref } from "@/lib/theme";
import { LANGS, useI18n } from "@/lib/i18n";
import { FORM_MAX, useLayout } from "@/lib/layout";
import { germanVoices, speakGerman, stopSpeaking } from "@/lib/speak";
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

/** Một ô số liệu trong thẻ hồ sơ */
function Tile({
  value,
  label,
  first,
}: {
  value: string;
  label: string;
  first?: boolean;
}) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        gap: 2,
        paddingVertical: 12,
        borderLeftWidth: first ? 0 : 1,
        borderLeftColor: C.line,
      }}
    >
      <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      <Text
        style={{ color: C.muted, fontSize: 12, textAlign: "center" }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/** Thẻ hồ sơ: ảnh · tên · email (chạm → Tài khoản) + số liệu học tập (chạm → Thống kê) */
function ProfileCard({ user }: { user: User }) {
  const { t } = useI18n();
  const [stats, setStats] = useState<Pick<Stats, "streak" | "dueToday" | "mastery"> | null>(null);

  // Số từ đã lưu + chuỗi ngày / mục đến hạn: tải lại mỗi lần mở tab
  useFocusEffect(
    useCallback(() => {
      api<Stats>(`/stats?tz=${new Date().getTimezoneOffset()}`).then(setStats, () => {});
    }, []),
  );

  const words = stats && Object.values(stats.mastery).reduce((a, b) => a + b, 0); // như web: không tính câu ⭐
  const num = (n: number | null | undefined) => (n === null || n === undefined ? "—" : String(n));
  return (
    <View style={{ backgroundColor: C.card, borderRadius: R.lg, ...STICKER, overflow: "hidden" }}>
      <Pressable
        onPress={() => router.push("/account" as Href)}
        accessibilityRole="button"
        accessibilityLabel={`${user.name}, ${t("acc.manage")}`}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, backgroundColor: pressed ? C.card2 : "transparent" })}
      >
        <ProfileAvatar user={user} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ flexShrink: 1, color: C.text, fontFamily: DISPLAY, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 }} numberOfLines={1}>
              {user.name}
            </Text>
            {user.role === "admin" && (
              <View style={{ backgroundColor: C.accentSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ color: C.accentText, fontSize: 11, fontWeight: "700" }}>{t("acc.admin")}</Text>
              </View>
            )}
          </View>
          <Text style={{ color: C.muted, fontSize: 14 }} numberOfLines={1}>
            {user.email}
          </Text>
        </View>
        <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
      </Pressable>
      <Pressable
        onPress={() => router.push("/stats")}
        accessibilityRole="button"
        accessibilityLabel={t("acc.viewStats")}
        style={({ pressed }) => ({ flexDirection: "row", borderTopWidth: 1, borderTopColor: C.line, backgroundColor: pressed ? C.card2 : "transparent" })}
      >
        <Tile first value={num(words)} label={t("acc.tileWords")} />
        <Tile value={num(stats?.streak)} label={t("acc.tileStreak")} />
        <Tile value={num(stats?.dueToday)} label={t("acc.tileDue")} />
      </Pressable>
    </View>
  );
}

/** Học tập: thống kê · hạng bằng + bang LiD */
function LearningSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  return (
    <Section title={t("acc.learning")}>
      {user && <Row first icon="chart.bar" title={t("acc.viewStats")} onPress={() => router.push("/stats")} />}
      <Row first={!user} icon="slider.horizontal.3" title={t("acc.learnPrefs")} onPress={() => router.push("/quiz/settings")} />
    </Section>
  );
}

/** Cài đặt: ngôn ngữ giao diện (đang đăng nhập thì lưu vào tài khoản) · giọng đọc tiếng Đức (luôn tự động, chạm để nghe thử) */
function SettingsSection() {
  const { lang, t } = useI18n();
  const { changeLang } = useAuth();
  const [langOpen, setLangOpen] = useState(false);
  const [voices, setVoices] = useState<number | null>(null); // số giọng tiếng Đức trong máy

  // Tải lại mỗi lần mở tab: người dùng có thể vừa tải thêm giọng trong Cài đặt
  useFocusEffect(
    useCallback(() => {
      germanVoices(true).then((v) => setVoices(v.length));
      return () => void stopSpeaking();
    }, []),
  );

  const scheme = useScheme();
  const themePref = useThemePref();
  const switchTheme = useSwitchTheme();
  return (
    <Section title={t("acc.sectionSettings")} footer={voices === 0 ? t("voice.none") : undefined}>
      <Row
        first
        icon={scheme === "dark" ? "moon" : "sun.max"}
        title={t("theme.title")}
        chevron={false}
        trailing={
          <Segmented
            shrink
            options={[
              ["light", t("theme.light")],
              ["dark", t("theme.dark")],
              ["system", t("theme.system")],
            ]}
            value={themePref}
            onChange={switchTheme}
          />
        }
      />
      <Row
        icon="globe"
        title={t("acc.language")}
        value={LANGS.find((l) => l.code === lang)?.label}
        open={langOpen}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setLangOpen(!langOpen);
        }}
      >
        <Segmented
          options={LANGS.map((l) => [l.code, l.label] as const)}
          value={lang}
          onChange={changeLang}
        />
      </Row>
      {voices !== null && (
        <Row
          icon="waveform"
          title={t("voice.title")}
          chevron={false}
          trailing={
            <SymbolView
              name="play.circle.fill"
              size={22}
              tintColor={C.accentText}
            />
          }
          onPress={() => speakGerman(t("voice.sample")).catch(() => {})}
        />
      )}
    </Section>
  );
}

/** Nhắc học hằng ngày (thông báo cục bộ) — chỉ khi đã đăng nhập: nội dung lấy từ tiến độ trên tài khoản */
function ReminderSettings() {
  const { t } = useI18n();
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

  if (!p) return null;
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <Section title={t("remind.section")} footer={t("remind.footer")}>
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
      {p.on && <ReminderSectionRows />}
    </Section>
  );
}

/** Bật / tắt nhắc học hằng ngày theo từng phần (Tiếng Đức · Lái xe · LiD) */
function ReminderSectionRows() {
  const { t } = useI18n();
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const mutes = useReminderMutes(uid);
  const rows: [ReminderSection, string, SFSymbol][] = [
    ["de", t("remind.secDeutsch"), "book"],
    ["laixe", t("remind.secLaixe"), "car"],
    ["lid", t("remind.secLid"), "building.columns"],
  ];
  const toggle = async (sec: ReminderSection) => {
    await toggleReminderMute(sec, uid);
    void syncDailyReminder(true);
  };
  return (
    <>
      {rows.map(([sec, label, icon]) => (
        <Row
          key={sec}
          icon={icon}
          title={label}
          chevron={false}
          trailing={<Switch value={!mutes[sec]} onValueChange={() => void toggle(sec)} accessibilityLabel={label} style={{ alignSelf: "center" }} />}
        />
      ))}
    </>
  );
}

/** Hỗ trợ (góp ý, báo lỗi, chia sẻ, giới thiệu) · quyền riêng tư & pháp lý — giống nhau khi đã / chưa đăng nhập */
function MoreSections() {
  const { t } = useI18n();
  const share = () =>
    Share.share({ message: t("set.shareMessage", { url: API_URL }) }).catch(
      () => {},
    );
  return (
    <>
      <Section title={t("set.sectionSupport")}>
        <Row
          first
          icon="bubble.left"
          title={t("set.feedback")}
          onPress={() =>
            router.push({ pathname: "/feedback", params: { kind: "idea" } })
          }
        />
        <Row
          icon="ant"
          title={t("set.reportBug")}
          onPress={() =>
            router.push({ pathname: "/feedback", params: { kind: "bug" } })
          }
        />
        <Row
          icon="square.and.arrow.up"
          title={t("set.share")}
          chevron={false}
          onPress={share}
        />
        <Row
          icon="questionmark.circle"
          title={t("legal.support")}
          external
          onPress={() => openLegal("support")}
        />
        <Row
          icon="info.circle"
          title={t("legal.about")}
          external
          onPress={() => openLegal("about")}
        />
      </Section>

      <Section title={t("set.sectionLegal")}>
        <Row
          first
          icon="hand.raised"
          title={t("set.privacy")}
          onPress={() => router.push("/privacy")}
        />
        <Row
          icon="lock.shield"
          title={t("set.privacyPolicy")}
          external
          onPress={() => openLegal("privacy")}
        />
        <Row
          icon="doc.text"
          title={t("set.terms")}
          external
          onPress={() => openLegal("terms")}
        />
        <Row
          icon="building.2"
          title={t("legal.impressum")}
          external
          onPress={() => openLegal("impressum")}
        />
      </Section>
    </>
  );
}

/** Dưới form đăng nhập / đăng ký: đồng ý Điều khoản + Chính sách (chạm để đọc) */
function Consent() {
  const { t } = useI18n();
  const link = (doc: "terms" | "privacy", label: string) => (
    <Text
      style={{ color: C.accentText, fontWeight: "700" }}
      onPress={() => openLegal(doc)}
      accessibilityRole="link"
    >
      {label}
    </Text>
  );
  return (
    <Text
      style={{
        color: C.muted,
        fontSize: 13,
        lineHeight: 19,
        textAlign: "center",
        marginHorizontal: 14,
        marginTop: -8,
      }}
    >
      {t("set.consentPre")}
      {link("terms", t("set.terms"))}
      {t("set.consentAnd")}
      {link("privacy", t("set.privacyPolicy"))}
      {t("set.consentPost")}
    </Text>
  );
}

export default function SettingsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const { tablet } = useLayout();
  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar />
      {/* iOS: ScrollView tự chừa bàn phím; Android không hỗ trợ automaticallyAdjustKeyboardInsets nên cần padding */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "android"} style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            width: "100%",
            maxWidth: FORM_MAX,
            alignSelf: "center",
            padding: 16,
            paddingTop: tablet ? 40 : 16,
            gap: 24,
            paddingBottom: 120, // chừa chỗ cho thanh tab nổi
          }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.h1}>{t("tabs.settings")}</Text>
          {ready && (
            <>
              {user ? (
                <ProfileCard key={user.id} user={user} />
              ) : (
                <>
                  <AuthForm />
                  <Consent />
                </>
              )}
              <LearningSection user={user} />
              <SettingsSection />
              {user && <ReminderSettings key={`remind-${user.id}`} />}
              <MoreSections />
              {user?.role === "admin" && (
                <Section title={t("admin.section")} footer={t("admin.hint")}>
                  <Row first icon="chart.bar.xaxis" title={t("admin.dashboard")} onPress={() => router.push("/admin")} />
                  <Row icon="play.rectangle.on.rectangle" title={t("admin.lessons")} onPress={() => router.push("/admin/lessons")} />
                  <Row icon="exclamationmark.bubble" title={t("admin.feedback")} onPress={() => router.push("/admin/feedback")} />
                  <Row icon="person.2" title={t("admin.users")} onPress={() => router.push("/admin/users")} />
                </Section>
              )}
            </>
          )}
          <View style={{ alignItems: "center", gap: 2 }}>
            <Text style={{ color: C.muted, fontSize: 12 }}>HalloVN {Constants.expoConfig?.version}</Text>
            {__DEV__ && (
              <Text style={{ color: C.muted, fontSize: 12 }}>
                Server: {API_URL}
              </Text>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
