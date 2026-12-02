import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import Constants from "expo-constants";
import {
  ActionSheetIOS,
  ActivityIndicator,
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
import { Button, ErrorText, Input, Segmented, styles } from "@/components/ui";
import { AuthForm } from "@/components/AuthForm";
import { ICON, Row, Section } from "@/components/SettingsList";
import {
  api,
  API_URL,
  avatarSource,
  fileForm,
  type Stats,
  type User,
} from "@/lib/api";
import { confirmDestructive, notice, showError } from "@/lib/dialogs";
import { BrandBar } from "@/components/Brand";
import { useSwitchTheme } from "@/components/ThemeRoot";
import { purgeAccountLocalData, useAuth } from "@/lib/auth";
import { useDueCount } from "@/lib/due";
import { openLegal } from "@/lib/legal";
import { C, STICKER, useScheme, useThemePref } from "@/lib/theme";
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

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

/** "2026-10-19 08:00:00" (UTC) → "tháng 10 năm 2026" / "October 2026" / "Oktober 2026" */
const monthYear = (createdAt: string, lang: string) => {
  const d = new Date(createdAt.replace(" ", "T") + "Z");
  return isNaN(+d)
    ? createdAt.slice(0, 10)
    : d.toLocaleDateString(lang, { month: "long", year: "numeric" });
};

const AVATAR_SIZE = 400; // cạnh ảnh đại diện gửi lên server (px) — đủ nét cho màn Retina, chỉ ~50 KB

/** Ảnh đại diện (chữ cái đầu tên khi chưa có ảnh) — chạm để chọn ảnh từ thư viện / xoá ảnh */
function Avatar({ user }: { user: User }) {
  const { t } = useI18n();
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false);

  const upload = async () => {
    try {
      const isPad = Platform.OS === "ios" && Platform.isPad;
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: !isPad,
        aspect: [1, 1],
        quality: 1,
      });
      if (picked.canceled || !picked.assets[0]) return;
      setBusy(true);
      const asset = picked.assets[0];
      // Cắt vuông (trên iPad tự crop chính giữa để tránh lỗi popover cropper của UIKit) → thu nhỏ → JPEG
      let chain = ImageManipulator.manipulate(asset.uri);
      if (isPad && asset.width && asset.height && asset.width !== asset.height) {
        const side = Math.min(asset.width, asset.height);
        chain = chain.crop({
          originX: Math.floor((asset.width - side) / 2),
          originY: Math.floor((asset.height - side) / 2),
          width: side,
          height: side,
        });
      }
      const img = await chain
        .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE })
        .renderAsync();
      const out = await img.saveAsync({
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
      const r = await api<{ user: User }>("/me/avatar", {
        method: "POST",
        body: fileForm(out.uri),
      });
      setUser(r.user);
    } catch (e) {
      showError(e, t("acc.avatarFailed"));
    } finally {
      setBusy(false);
    }
  };
  const remove = () =>
    confirmDestructive(
      t("acc.avatarRemoveConfirm"),
      t("acc.avatarRemoveBody"),
      t("acc.avatarRemove"),
      async () => {
        setBusy(true);
        try {
          setUser(
            (await api<{ user: User }>("/me/avatar", { method: "DELETE" }))
              .user,
          );
        } catch (e) {
          showError(e);
        } finally {
          setBusy(false);
        }
      },
    );
  const menu = () => {
    if (busy) return;
    if (!user.avatarUrl) return upload();
    if (Platform.OS !== "ios") {
      Alert.alert(t("acc.avatarChange"), undefined, [
        { text: t("cancel"), style: "cancel" },
        { text: t("acc.avatarRemove"), style: "destructive", onPress: remove },
        { text: t("acc.avatarPick"), onPress: upload },
      ]);
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [t("acc.avatarPick"), t("acc.avatarRemove"), t("cancel")],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (i) => (i === 0 ? upload() : i === 1 ? remove() : undefined),
    );
  };

  return (
    <Pressable
      onPress={menu}
      accessibilityRole="button"
      accessibilityLabel={t("acc.avatarChange")}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: C.accentDark,
          borderWidth: 3,
          borderColor: C.accentSoft,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {user.avatarUrl ? (
          <Image
            source={avatarSource(user.avatarUrl)}
            alt=""
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800" }}>
            {initials(user.name)}
          </Text>
        )}
        {busy && (
          <View
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: "rgba(0,0,0,0.45)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ActivityIndicator color="#fff" />
          </View>
        )}
      </View>
      {/* Huy hiệu máy ảnh: báo ảnh đại diện đổi được */}
      <View
        style={{
          position: "absolute",
          right: -2,
          bottom: -2,
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: C.card2,
          borderWidth: 2,
          borderColor: C.card,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SymbolView name="camera.fill" size={11} tintColor={C.text} />
      </View>
    </Pressable>
  );
}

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

/** Thẻ đầu trang: ảnh · tên · email · vai trò — bên dưới là số liệu học tập (chạm → màn Thống kê) */
function ProfileCard({
  user,
  stats,
}: {
  user: User;
  stats: Pick<Stats, "streak" | "dueToday" | "mastery"> | null;
}) {
  const { t, lang } = useI18n();
  const words =
    stats && Object.values(stats.mastery).reduce((a, b) => a + b, 0); // như web: không tính câu ⭐
  const num = (n: number | null | undefined) =>
    n === null || n === undefined ? "—" : String(n);
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, overflow: "hidden" }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 16,
        }}
      >
        <Avatar user={user} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text
              style={{ flexShrink: 1, color: C.text, fontFamily: DISPLAY, fontSize: 20, fontWeight: "800", letterSpacing: -0.4 }}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {user.name}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: user.role === "admin" ? C.accentSoft : C.card2,
                borderRadius: 6,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <SymbolView
                name={user.role === "admin" ? "key.fill" : "graduationcap.fill"}
                size={11}
                tintColor={user.role === "admin" ? C.accentText : C.muted}
              />
              <Text style={{ color: user.role === "admin" ? C.accentText : C.muted, fontSize: 11, fontWeight: "700" }}>
                {user.role === "admin" ? t("acc.admin") : t("acc.student")}
              </Text>
            </View>
          </View>
          <Text style={{ color: C.muted, fontSize: 14 }} numberOfLines={1}>
            {user.email}
          </Text>
          <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
            {t("acc.memberSince", { date: monthYear(user.createdAt, lang) })}
          </Text>
        </View>
      </View>
      <Pressable
        onPress={() => router.push("/stats")}
        accessibilityRole="button"
        accessibilityLabel={t("acc.viewStats")}
        style={({ pressed }) => ({
          borderTopWidth: 1,
          borderTopColor: C.line,
          backgroundColor: pressed ? C.card2 : "transparent",
        })}
      >
        <View style={{ flexDirection: "row" }}>
          <Tile first value={num(words)} label={t("acc.tileWords")} />
          <Tile value={num(stats?.streak)} label={t("acc.tileStreak")} />
          <Tile value={num(stats?.dueToday)} label={t("acc.tileDue")} />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: C.line,
          }}
        >
          <SymbolView
            name="chart.bar.fill"
            size={13}
            tintColor={C.accentText}
          />
          <Text
            style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}
          >
            {t("acc.viewStats")}
          </Text>
          <SymbolView
            name="chevron.right"
            size={11}
            tintColor={C.accentText}
            weight="semibold"
          />
        </View>
      </Pressable>
    </View>
  );
}

/** Cài đặt: ngôn ngữ giao diện (đang đăng nhập thì lưu vào tài khoản) · giọng đọc tiếng Đức (luôn tự động, chạm để nghe thử) */
function SettingsSection() {
  const { lang, t } = useI18n();
  const { user, changeLang } = useAuth();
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
  const voiceNote =
    voices === null
      ? undefined
      : voices
        ? t(Platform.OS === "ios" ? "voice.note" : "voice.noteAndroid")
        : t("voice.none");
  return (
    <Section title={t("acc.sectionSettings")} footer={voiceNote}>
      <Row
        first
        icon={scheme === "dark" ? "moon.fill" : "sun.max.fill"}
        iconBg={ICON.gold}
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
        iconBg={ICON.gem}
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
        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18 }}>
          {user ? t("acc.langNote") : t("acc.langNoteGuest")}
        </Text>
      </Row>
      {voices !== null && (
        <Row
          icon="waveform"
          iconBg={ICON.ok}
          title={t("voice.title")}
          value={t("voice.auto")}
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
        icon="bell.fill"
        iconBg={ICON.red}
        title={t("remind.toggle")}
        subtitle={t("remind.toggleSub")}
        chevron={false}
        trailing={<Switch value={p.on} onValueChange={toggle} accessibilityLabel={t("remind.toggle")} />}
      />
      {p.on && (
        <Row
          icon="clock.fill"
          iconBg={ICON.grape}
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
  );
}

/** Quyền riêng tư · hỗ trợ (góp ý, báo lỗi, chia sẻ) · pháp lý — giống nhau khi đã / chưa đăng nhập */
function MoreSections() {
  const { t } = useI18n();
  const share = () =>
    Share.share({ message: t("set.shareMessage", { url: API_URL }) }).catch(
      () => {},
    );
  return (
    <>
      <Section title={t("set.sectionPrivacy")}>
        <Row
          first
          icon="hand.raised.fill"
          iconBg={ICON.gem}
          title={t("set.privacy")}
          subtitle={t("set.privacySub")}
          onPress={() => router.push("/privacy")}
        />
      </Section>

      <Section title={t("set.sectionSupport")}>
        <Row
          first
          icon="bubble.left.and.text.bubble.right.fill"
          iconBg={ICON.blue}
          title={t("set.feedback")}
          subtitle={t("set.feedbackSub")}
          onPress={() =>
            router.push({ pathname: "/feedback", params: { kind: "idea" } })
          }
        />
        <Row
          icon="ant.fill"
          iconBg={ICON.red}
          title={t("set.reportBug")}
          subtitle={t("set.reportBugSub")}
          onPress={() =>
            router.push({ pathname: "/feedback", params: { kind: "bug" } })
          }
        />
        <Row
          icon="square.and.arrow.up"
          iconBg={ICON.grape}
          title={t("set.share")}
          chevron={false}
          onPress={share}
        />
      </Section>

      <Section title={t("set.sectionLegal")}>
        <Row
          first
          icon="lock.shield.fill"
          iconBg={ICON.slate}
          title={t("set.privacyPolicy")}
          external
          onPress={() => openLegal("privacy")}
        />
        <Row
          icon="doc.text.fill"
          iconBg={ICON.slate}
          title={t("set.terms")}
          external
          onPress={() => openLegal("terms")}
        />
        <Row
          icon="building.2.fill"
          iconBg={ICON.slate}
          title={t("legal.impressum")}
          external
          onPress={() => openLegal("impressum")}
        />
        <Row
          icon="questionmark.circle.fill"
          iconBg={ICON.slate}
          title={t("legal.support")}
          external
          onPress={() => openLegal("support")}
        />
        <Row
          icon="info.circle.fill"
          iconBg={ICON.slate}
          title={t("legal.about")}
          external
          onPress={() => openLegal("about")}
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

type Panel = "profile" | "email" | "password" | "delete" | null;

function Signed({ user }: { user: User }) {
  const { logout, setUser, setToken } = useAuth();
  const { t } = useI18n();
  const [panel, setPanel] = useState<Panel>(null);
  const [stats, setStats] = useState<Pick<
    Stats,
    "streak" | "dueToday" | "mastery"
  > | null>(null);
  const [name, setName] = useState(user.name);
  const [newEmail, setNewEmail] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [codeSentTo, setCodeSentTo] = useState(""); // khác rỗng = đã gửi mã tới email mới, đang chờ nhập
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const hasPassword = user.hasPassword !== false; // tài khoản Google / Apple: chưa có mật khẩu

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const id = setTimeout(() => setEmailCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [emailCooldown]);

  // Số từ đã lưu + chuỗi ngày / mục đến hạn: tải lại mỗi lần mở tab
  useFocusEffect(
    useCallback(() => {
      api<Stats>(`/stats?tz=${new Date().getTimezoneOffset()}`).then(
        setStats,
        () => {},
      );
    }, []),
  );

  const toggle = (p: Panel) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPanel(panel === p ? null : p);
    setErr("");
    setMsg("");
  };

  const run = async (fn: () => Promise<void>) => {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = () =>
    run(async () => {
      const r = await api<{ user: User }>("/me", {
        method: "PATCH",
        body: { name },
      });
      setUser(r.user);
      setMsg(t("acc.saved"));
    });

  const sendEmailCode = (resend = false) =>
    run(async () => {
      const target = codeSentTo || newEmail.trim().toLowerCase();
      await api("/me/email/code", {
        method: "POST",
        body: { email: target, password: emailPw },
      });
      setCodeSentTo(target);
      setEmailCooldown(60);
      if (resend) setMsg(t("auth.resent"));
      else setEmailCode("");
    });

  const confirmEmail = () =>
    run(async () => {
      const r = await api<{ user: User }>("/me/email", {
        method: "POST",
        body: { email: codeSentTo, code: emailCode },
      });
      setUser(r.user);
      setCodeSentTo("");
      setNewEmail("");
      setEmailPw("");
      setEmailCode("");
      setEmailCooldown(0);
      setMsg(t("acc.emailChanged"));
    });

  const changePassword = () =>
    run(async () => {
      if (next !== confirmPw) throw new Error(t("acc.pwMismatch"));
      const r = await api<{ token: string }>("/me/password", {
        method: "POST",
        body: { current, next },
      });
      await setToken(r.token);
      setCurrent("");
      setNext("");
      setConfirmPw("");
      setMsg(hasPassword ? t("acc.pwChanged") : t("acc.pwSet"));
      setUser({ ...user, hasPassword: true });
    });

  const confirmLogout = () =>
    confirmDestructive(
      t("acc.logoutConfirm"),
      t("acc.logoutBody"),
      t("acc.logout"),
      logout,
    );

  const logoutOthers = () =>
    confirmDestructive(
      t("acc.logoutOthersConfirm"),
      t("acc.logoutOthersBody"),
      t("acc.logoutOthers"),
      async () => {
        try {
          const r = await api<{ token: string }>("/me/logout-all", {
            method: "POST",
          });
          await setToken(r.token);
          notice(t("acc.logoutOthersDone"));
        } catch (e) {
          showError(e);
        }
      },
    );

  const deleteAccount = () =>
    confirmDestructive(
      t("acc.deleteConfirm"),
      t("acc.deleteConfirmSub"),
      t("acc.deleteAction"),
      () =>
        run(async () => {
          const uid = user.id;
          await api("/me", { method: "DELETE", body: { password: delPw } });
          await purgeAccountLocalData(uid);
          await logout();
        }),
    );

  const feedback = (
    <>
      <ErrorText>{err}</ErrorText>
      {!!msg && (
        <Text style={{ color: C.accentText, fontWeight: "600" }}>{msg}</Text>
      )}
    </>
  );
  const nameChanged = name.trim() !== user.name;

  return (
    <>
      <ProfileCard user={user} stats={stats} />

      <Section title={t("acc.sectionAccount")}>
        <Row
          first
          icon="person.text.rectangle"
          iconBg={ICON.blue}
          title={t("acc.profile")}
          open={panel === "profile"}
          onPress={() => toggle("profile")}
        >
          <Input
            value={name}
            onChangeText={setName}
            placeholder={t("acc.displayName")}
            autoComplete="name"
            textContentType="name"
          />
          {feedback}
          <Button
            title={t("acc.save")}
            variant="primary"
            onPress={saveProfile}
            loading={busy}
            disabled={!nameChanged || !name.trim()}
          />
        </Row>
        {!user.fixedAdmin && (
          <>
            <Row
              icon="envelope.fill"
              iconBg={ICON.gem}
              title={t("acc.changeEmail")}
              open={panel === "email"}
              onPress={() => toggle("email")}
            >
              {codeSentTo ? (
                <>
                  <Text style={styles.muted}>
                    {t("auth.codeSub", { email: codeSentTo })}
                  </Text>
                  <Input
                    value={emailCode}
                    onChangeText={(v) => setEmailCode(v.replace(/\D/g, "").slice(0, 6))}
                    placeholder={t("auth.code")}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                  />
                  {feedback}
                  <Button
                    title={t("acc.confirmEmail")}
                    variant="primary"
                    onPress={confirmEmail}
                    loading={busy}
                    disabled={emailCode.length !== 6}
                  />
                  <Button
                    title={emailCooldown > 0 ? t("auth.resendIn", { s: emailCooldown }) : t("auth.resend")}
                    onPress={() => sendEmailCode(true)}
                    disabled={emailCooldown > 0 || busy}
                  />
                  <Button
                    title={t("acc.backEmail")}
                    onPress={() => {
                      setCodeSentTo("");
                      setEmailCooldown(0);
                      setErr("");
                      setMsg("");
                    }}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.muted}>{user.email}</Text>
                  <Input
                    value={newEmail}
                    onChangeText={setNewEmail}
                    placeholder={t("acc.newEmail")}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    textContentType="emailAddress"
                  />
                  {hasPassword && (
                    <Input
                      value={emailPw}
                      onChangeText={setEmailPw}
                      placeholder={t("acc.currentPw")}
                      secureTextEntry
                      autoComplete="current-password"
                      textContentType="password"
                    />
                  )}
                  {feedback}
                  <Button
                    title={t("auth.sendCode")}
                    variant="primary"
                    onPress={() => sendEmailCode(false)}
                    loading={busy}
                    disabled={!newEmail.trim() || (hasPassword && !emailPw)}
                  />
                </>
              )}
            </Row>
            <Row
              icon="key.fill"
              iconBg={ICON.grape}
              title={hasPassword ? t("acc.changePw") : t("acc.setPw")}
              open={panel === "password"}
              onPress={() => toggle("password")}
            >
              {hasPassword ? (
                <Input
                  value={current}
                  onChangeText={setCurrent}
                  placeholder={t("acc.currentPw")}
                  secureTextEntry
                  autoComplete="current-password"
                  textContentType="password"
                />
              ) : (
                <Text style={styles.muted}>{t("acc.setPwNote")}</Text>
              )}
              <Input
                value={next}
                onChangeText={setNext}
                placeholder={t("acc.newPw")}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <Input
                value={confirmPw}
                onChangeText={setConfirmPw}
                placeholder={t("acc.confirmPw")}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
              />
              {feedback}
              <Button
                title={hasPassword ? t("acc.changePw") : t("acc.setPw")}
                variant="primary"
                onPress={changePassword}
                loading={busy}
                disabled={
                  (hasPassword && !current) || next.length < 8 || !confirmPw
                }
              />
            </Row>
          </>
        )}
      </Section>

      <SettingsSection />

      <ReminderSettings />

      <MoreSections />

      {user.role === "admin" && (
        <Section title={t("admin.section")} footer={t("admin.hint")}>
          <Row
            first
            icon="person.2.fill"
            iconBg={ICON.gold}
            title={t("admin.users")}
            onPress={() => router.push("/admin/users")}
          />
        </Section>
      )}

      <Section>
        <Row
          first
          icon="rectangle.portrait.and.arrow.right"
          iconBg={C.redSoft}
          color={C.redText}
          title={t("acc.logout")}
          chevron={false}
          onPress={confirmLogout}
        />
        <Row
          icon="iphone.and.arrow.forward"
          iconBg={C.redSoft}
          color={C.redText}
          title={t("acc.logoutOthers")}
          chevron={false}
          onPress={logoutOthers}
        />
      </Section>

      {!user.fixedAdmin && (
        <Section footer={t("acc.deleteSub")}>
          <Row
            first
            icon="trash.fill"
            iconBg={C.redSoft}
            color={C.redText}
            title={t("acc.deleteTitle")}
            open={panel === "delete"}
            onPress={() => toggle("delete")}
          >
            {hasPassword ? (
              <Input
                value={delPw}
                onChangeText={setDelPw}
                placeholder={t("acc.deletePw")}
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
              />
            ) : (
              <Text style={styles.muted}>{t("acc.deleteNoPw")}</Text>
            )}
            {feedback}
            <Button
              title={t("acc.deleteTitle")}
              variant="red"
              onPress={deleteAccount}
              loading={busy}
              disabled={hasPassword && !delPw}
            />
          </Row>
        </Section>
      )}
    </>
  );
}

export default function SettingsScreen() {
  const { user, ready } = useAuth();
  const due = useDueCount();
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
            <Section>
              <Row
                first
                icon="book.closed.fill"
                iconBg={ICON.ok}
                title={t("tabs.vocab")}
                value={due ? t("decks.due", { n: due }) : undefined}
                valueColor={C.amber}
                onPress={() => router.push("/vocab")}
              />
              <Row
                icon="trophy.fill"
                iconBg={ICON.gold}
                title={t("board.title")}
                onPress={() => router.push("/leaderboard")}
              />
              <Row
                icon="slider.horizontal.3"
                iconBg={ICON.gem}
                title={t("acc.learning")}
                subtitle={t("acc.learningSub")}
                onPress={() => router.push("/quiz/settings")}
              />
            </Section>
          )}
          {ready &&
            (user ? <Signed key={user.id} user={user} /> : <AuthForm />)}
          {ready && !user && (
            <>
              <Consent />
              <SettingsSection />
              <MoreSections />
            </>
          )}
          <View style={{ alignItems: "center", gap: 2 }}>
            <Text style={{ color: C.muted, fontSize: 12, fontWeight: "600" }}>
              {Constants.expoConfig?.name} ·{" "}
              {t("acc.version", { v: Constants.expoConfig?.version ?? "—" })}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12 }}>
              © {new Date().getFullYear()} HalloVN
            </Text>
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
