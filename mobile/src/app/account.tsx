import { useEffect, useState } from "react";
import { Stack, router } from "expo-router";
import { KeyboardAvoidingView, LayoutAnimation, Platform, ScrollView, View } from "react-native";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { ICON, Row, Section } from "@/components/SettingsList";
import { DISPLAY, Text } from "@/components/Text";
import { Button, ErrorText, Input, styles } from "@/components/ui";
import { api, type User } from "@/lib/api";
import { purgeAccountLocalData, useAuth } from "@/lib/auth";
import { confirmDestructive, notice, showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { C } from "@/lib/theme";

/** "2026-10-19 08:00:00" (UTC) → "tháng 10 năm 2026" / "October 2026" / "Oktober 2026" */
const monthYear = (createdAt: string, lang: string) => {
  const d = new Date(createdAt.replace(" ", "T") + "Z");
  return isNaN(+d)
    ? createdAt.slice(0, 10)
    : d.toLocaleDateString(lang, { month: "long", year: "numeric" });
};

type Panel = "profile" | "email" | "password" | "delete" | null;

function Account({ user }: { user: User }) {
  const { logout, setUser, setToken } = useAuth();
  const { t, lang } = useI18n();
  const [panel, setPanel] = useState<Panel>(null);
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
      <View style={{ alignItems: "center", gap: 4 }}>
        <ProfileAvatar user={user} editable />
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 22, fontWeight: "800", marginTop: 8, textAlign: "center" }} numberOfLines={2} accessibilityRole="header">
          {user.name}
        </Text>
        <Text style={{ color: C.muted, fontSize: 14 }} numberOfLines={1}>
          {user.email}
        </Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>
          {t("acc.memberSince", { date: monthYear(user.createdAt, lang) })}
        </Text>
      </View>

      <Section title={t("acc.profile")}>
        <Row
          first
          icon="person.text.rectangle"
          iconBg={ICON.blue}
          title={t("acc.displayName")}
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

      <Section title={t("acc.sectionSession")}>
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

/** Tài khoản: ảnh · tên · email · mật khẩu · đăng xuất · xoá tài khoản (mở từ thẻ hồ sơ ở Cài đặt) */
export default function AccountScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const signedOut = ready && !user;

  // Đăng xuất / xoá tài khoản xong (hoặc mở khi chưa đăng nhập) → về Cài đặt
  useEffect(() => {
    if (!signedOut) return;
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }, [signedOut]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("acc.sectionAccount") }} />
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "android"} style={{ flex: 1 }}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 24, paddingBottom: 48 }}
        >
          {user && <Account key={user.id} user={user} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
