import { Image } from "expo-image";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useEffect, useRef, useState, type ComponentRef, type Ref } from "react";
import { ActivityIndicator, Pressable, View, type TextInputProps } from "react-native";
import { DISPLAY, Text, TextInput } from "./Text";
import { useAuth } from "@/lib/auth";
import { SocialLogin } from "@/components/SocialLogin";
import { haptic } from "@/lib/haptics";
import { C, alpha } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Ô nhập có nhãn, icon đầu dòng, viền sáng khi focus, báo lỗi ngay dưới ô */
type InputRef = ComponentRef<typeof TextInput>;

function Field({
  label,
  icon,
  error,
  secure,
  ref,
  ...props
}: TextInputProps & {
  label: string;
  icon: SFSymbol;
  error?: string;
  secure?: boolean;
  ref?: Ref<InputRef>;
}) {
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? C.red : focused ? C.accent : C.border;
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: "700" }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 48,
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 12,
          borderWidth: 1.5,
          borderColor,
          backgroundColor: C.card,
        }}
      >
        <SymbolView name={icon} size={18} tintColor={focused ? C.accentText : C.muted} />
        <TextInput
          ref={ref}
          placeholderTextColor={C.muted}
          secureTextEntry={secure && hidden}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[{ flex: 1, color: C.text, fontSize: 16 }, props.style]}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t("auth.showPw") : t("auth.hidePw")}
          >
            <SymbolView name={hidden ? "eye" : "eye.slash"} size={18} tintColor={C.muted} />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={{ color: C.redText, fontSize: 12 }}>{error}</Text>}
    </View>
  );
}

/** Nút chính màu xanh (đang xử lý → vòng xoay) */
function PrimaryButton({ title, onPress, busy, disabled }: { title: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptic.firm();
        onPress();
      }}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy, disabled: !!disabled }}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: 12,
        backgroundColor: C.buttonBg,
        alignItems: "center",
        justifyContent: "center",
        opacity: busy || disabled ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {busy ? <ActivityIndicator color={C.onAccent} /> : <Text style={{ color: C.onAccent, fontSize: 17, fontWeight: "700" }}>{title}</Text>}
    </Pressable>
  );
}

/** Quên mật khẩu: nhập email → nhận mã 6 số → nhập mã + mật khẩu mới ngay trong app (đặt xong là đăng nhập luôn) */
function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const { t } = useI18n();
  const { sendPasswordReset, resetPassword } = useAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const busyRef = useRef(false);
  const passwordRef = useRef<InputRef>(null);
  const confirmRef = useRef<InputRef>(null);
  const invalidEmail = !EMAIL_RE.test(email.trim());

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const run = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const send = (resend = false) =>
    run(async () => {
      await sendPasswordReset(email.trim());
      setCode("");
      setStep("code");
      setCooldown(60);
      if (resend) setNotice(t("auth.resent"));
    });

  const pwError = password && password.length < 8 ? t("auth.errPwShort") : undefined;
  const confirmError = confirmPw && confirmPw !== password ? t("auth.errPwMismatch") : undefined;
  const canSave = code.length === 6 && password.length >= 8 && password === confirmPw;
  const save = () => {
    if (!canSave || busyRef.current) return;
    run(() => resetPassword(email.trim(), code, password)); // thành công → đã đăng nhập, màn này tự đóng
  };

  return (
    <View style={{ gap: 18, paddingTop: 4 }}>
      <View style={{ alignItems: "center", gap: 8 }}>
        <View
          style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" }}
        >
          <SymbolView name={step === "code" ? "envelope.badge" : "key.fill"} size={32} tintColor={C.accentText} weight="semibold" />
        </View>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 22, fontWeight: "800" }}>
          {step === "code" ? t("auth.resetTitle") : t("auth.forgotTitle")}
        </Text>
        <Text style={{ color: C.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>
          {step === "code" ? t("auth.resetSub", { email: email.trim() }) : t("auth.forgotSub")}
        </Text>
      </View>

      <View style={{ gap: 12 }}>
        {step === "email" ? (
          <Field
            label={t("auth.email")}
            icon="envelope"
            value={email}
            onChangeText={setEmail}
            placeholder={t("auth.emailPh")}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            returnKeyType="send"
            onSubmitEditing={() => !invalidEmail && !busyRef.current && send()}
            autoFocus={!initialEmail}
          />
        ) : (
          <>
            <Field
              label={t("auth.code")}
              icon="number"
              value={code}
              onChangeText={(v) => {
                const c = v.replace(/\D/g, "").slice(0, 6);
                setCode(c);
                if (c.length === 6) passwordRef.current?.focus(); // đủ 6 số → sang ô mật khẩu
              }}
              placeholder="000000"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              style={{ fontSize: 24, fontWeight: "800", letterSpacing: 8 }}
            />
            <Field
              ref={passwordRef}
              label={t("auth.newPw")}
              icon="lock"
              secure
              value={password}
              onChangeText={setPassword}
              placeholder={t("auth.pwNewPh")}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmRef.current?.focus()}
              error={pwError}
            />
            <Field
              ref={confirmRef}
              label={t("auth.confirmPw")}
              icon="lock"
              secure
              value={confirmPw}
              onChangeText={setConfirmPw}
              placeholder={t("auth.confirmPwPh")}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={save}
              error={confirmError}
            />
          </>
        )}

        {!!error && (
          <Text accessibilityRole="alert" style={{ color: C.redText, fontSize: 14 }}>
            {error}
          </Text>
        )}
        {!!notice && <Text style={{ color: C.accentText, fontSize: 14, textAlign: "center" }}>{notice}</Text>}

        {step === "email" ? (
          <PrimaryButton title={t("auth.sendResetCode")} onPress={() => send()} busy={busy} disabled={invalidEmail} />
        ) : (
          <PrimaryButton title={t("auth.savePw")} onPress={save} busy={busy} disabled={!canSave} />
        )}

        {step === "code" && (
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Pressable
              onPress={() => {
                setStep("email");
                setCode("");
                setPassword("");
                setConfirmPw("");
                setCooldown(0);
                setError("");
                setNotice("");
              }}
              accessibilityRole="button"
              hitSlop={12}
            >
              <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "700" }}>← {t("auth.changeEmail")}</Text>
            </Pressable>
            <Pressable
              onPress={() => send(true)}
              disabled={cooldown > 0 || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: cooldown > 0 || busy }}
              hitSlop={12}
            >
              <Text style={{ color: cooldown > 0 ? C.muted : C.accentText, fontSize: 15, fontWeight: "700" }}>
                {cooldown > 0 ? t("auth.resendIn", { s: cooldown }) : t("auth.resend")}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <Pressable onPress={onBack} accessibilityRole="button" hitSlop={12} style={{ alignSelf: "center" }}>
        <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "800" }}>← {t("auth.backToLogin")}</Text>
      </Pressable>
    </View>
  );
}

/** Email đã nhập ở bước đầu + nút "Đổi" để quay lại sửa */
function EmailChip({ email, onChange }: { email: string; onChange: () => void }) {
  const { t } = useI18n();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 46,
        paddingLeft: 14,
        paddingRight: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.line,
        backgroundColor: C.card2,
      }}
    >
      <SymbolView name="envelope" size={16} tintColor={C.muted} />
      <Text numberOfLines={1} style={{ flex: 1, color: C.text, fontSize: 15, fontWeight: "600" }}>
        {email}
      </Text>
      <Pressable
        onPress={onChange}
        accessibilityRole="button"
        hitSlop={8}
        style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 8 }}
      >
        <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("auth.change")}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Màn đăng nhập / đăng ký (dùng chung tài khoản với web).
 * Luồng thống nhất: nhập email → đã đăng ký thì nhập mật khẩu; chưa đăng ký thì nhận mã 6 số → nhập mã → điền tên & mật khẩu.
 */
export function AuthForm() {
  const { checkEmail, login, register, sendSignupCode, verifySignupCode } = useAuth();
  const { t } = useI18n();
  const [step, setStep] = useState<"email" | "login" | "code" | "profile" | "forgot">("email");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [signupToken, setSignupToken] = useState("");
  const [touched, setTouched] = useState(false); // chỉ báo lỗi từng ô sau lần bấm gửi đầu tiên
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0); // giây chờ trước khi được gửi lại mã
  const busyRef = useRef(false);
  const passwordRef = useRef<InputRef>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const errors = {
    email: !email.trim() ? t("auth.errEmail") : !EMAIL_RE.test(email.trim()) ? t("auth.errEmailInvalid") : undefined,
    name: step === "profile" && !name.trim() ? t("auth.errName") : undefined,
    password: !password ? t("auth.errPw") : step === "profile" && password.length < 8 ? t("auth.errPwShort") : undefined,
  };
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const run = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const backToEmail = () => {
    setStep("email");
    setTouched(false);
    setPassword("");
    setCode("");
    setSignupToken("");
    setCooldown(0);
    setError("");
    setNotice("");
  };

  const submitEmail = () => {
    setTouched(true);
    if (errors.email || busyRef.current) return;
    void run(async () => {
      const res = await checkEmail(normalizedEmail);
      setTouched(false);
      if (res.exists) {
        setPassword("");
        setStep("login");
      } else {
        setCode("");
        setSignupToken("");
        setCooldown(res.cooldown);
        setStep("code");
      }
    });
  };

  const submitLogin = () => {
    setTouched(true);
    if (errors.password || busyRef.current) return;
    void run(() => login(normalizedEmail, password));
  };

  const verifyCodeStep = (c = code) => {
    if (c.length !== 6 || busyRef.current) return;
    void run(async () => {
      const token = await verifySignupCode(normalizedEmail, c);
      setSignupToken(token);
      setTouched(false);
      setPassword("");
      setStep("profile");
    });
  };

  const resendCode = () => {
    if (cooldown > 0 || busyRef.current) return;
    void run(async () => {
      await sendSignupCode(normalizedEmail);
      setCode("");
      setCooldown(60);
      setNotice(t("auth.resent"));
    });
  };

  const submitProfile = () => {
    setTouched(true);
    if (errors.name || errors.password || busyRef.current) return;
    void run(() => register(name.trim(), normalizedEmail, password, signupToken));
  };

  if (step === "forgot") {
    return (
      <ForgotPassword
        initialEmail={EMAIL_RE.test(email.trim()) ? normalizedEmail : ""}
        onBack={() => {
          setStep(EMAIL_RE.test(email.trim()) ? "login" : "email");
          setError("");
          setNotice("");
        }}
      />
    );
  }

  const heading =
    step === "email"
      ? [t("auth.emailTitle"), t("auth.emailSub")]
      : step === "login"
        ? [t("auth.welcome"), t("auth.welcomeSub")]
        : step === "code"
          ? [t("auth.codeTitle"), t("auth.codeSub", { email: normalizedEmail })]
          : [t("auth.profileTitle"), t("auth.profileSub")];

  return (
    <View style={{ gap: 18, paddingTop: 4 }}>
      {/* Thương hiệu */}
      <View style={{ alignItems: "center", gap: 8 }}>
        {step === "code" ? (
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 22,
              backgroundColor: C.accentSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <SymbolView name="envelope.badge" size={34} tintColor={C.accentText} weight="semibold" />
          </View>
        ) : (
          <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 84, height: 84 }} />
        )}
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 22, fontWeight: "800" }}>{heading[0]}</Text>
          <Text
            style={{
              color: C.muted,
              fontSize: 15,
              textAlign: "center",
              lineHeight: 21,
            }}
          >
            {heading[1]}
          </Text>
        </View>
      </View>

      {/* Form */}
      <View style={{ gap: 12 }}>
        {step === "email" && (
          <Field
            label={t("auth.email")}
            icon="envelope"
            value={email}
            onChangeText={setEmail}
            placeholder={t("auth.emailPh")}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            returnKeyType="go"
            onSubmitEditing={submitEmail}
            error={show("email")}
          />
        )}

        {step === "login" && (
          <>
            <EmailChip email={normalizedEmail} onChange={backToEmail} />
            <Field
              label={t("auth.password")}
              icon="lock"
              secure
              value={password}
              onChangeText={setPassword}
              placeholder={t("auth.pwPh")}
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submitLogin}
              autoFocus
              error={show("password")}
            />
            <Pressable
              onPress={() => {
                setStep("forgot");
                setError("");
                setNotice("");
              }}
              accessibilityRole="button"
              hitSlop={12}
              style={{ alignSelf: "flex-end", marginTop: -4 }}
            >
              <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("auth.forgot")}</Text>
            </Pressable>
          </>
        )}

        {step === "code" && (
          <Field
            label={t("auth.code")}
            icon="number"
            value={code}
            onChangeText={(v) => {
              const c = v.replace(/\D/g, "").slice(0, 6);
              setCode(c);
              if (c.length === 6) verifyCodeStep(c); // đủ 6 số → tự xác nhận
            }}
            placeholder="000000"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            style={{ fontSize: 24, fontWeight: "800", letterSpacing: 8 }}
          />
        )}

        {step === "profile" && (
          <>
            <EmailChip email={normalizedEmail} onChange={backToEmail} />
            <Field
              label={t("auth.name")}
              icon="person"
              value={name}
              onChangeText={setName}
              placeholder={t("auth.namePh")}
              autoComplete="name"
              textContentType="name"
              maxLength={60}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              submitBehavior="submit"
              error={show("name")}
            />
            <Field
              ref={passwordRef}
              label={t("auth.password")}
              icon="lock"
              secure
              value={password}
              onChangeText={setPassword}
              placeholder={t("auth.pwNewPh")}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={submitProfile}
              error={show("password")}
            />
          </>
        )}

        {!!error && (
          <View
            accessibilityRole="alert"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              padding: 12,
              borderRadius: 12,
              backgroundColor: alpha(C.red, 0.1),
              borderWidth: 1,
              borderColor: alpha(C.red, 0.3),
            }}
          >
            <SymbolView name="exclamationmark.circle.fill" size={18} tintColor={C.redText} />
            <Text style={{ flex: 1, color: C.redText, fontSize: 14 }}>{error}</Text>
          </View>
        )}

        {!!notice && <Text style={{ color: C.accentText, fontSize: 14, textAlign: "center" }}>{notice}</Text>}

        {step === "email" && <PrimaryButton title={t("auth.continueEmail")} onPress={submitEmail} busy={busy} />}
        {step === "login" && <PrimaryButton title={t("login")} onPress={submitLogin} busy={busy} />}
        {step === "code" && (
          <PrimaryButton title={t("auth.verifyCode")} onPress={() => verifyCodeStep()} busy={busy} disabled={code.length !== 6} />
        )}
        {step === "profile" && <PrimaryButton title={t("auth.completeSignup")} onPress={submitProfile} busy={busy} />}

        {step === "email" && <SocialLogin onError={setError} />}
      </View>

      {/* Bước nhập mã: đổi email / gửi lại mã */}
      {step === "code" && (
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: -6 }}>
          <Pressable onPress={backToEmail} accessibilityRole="button" hitSlop={12}>
            <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "700" }}>← {t("auth.changeEmail")}</Text>
          </Pressable>
          <Pressable
            onPress={resendCode}
            disabled={cooldown > 0 || busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: cooldown > 0 || busy }}
            hitSlop={12}
          >
            <Text style={{ color: cooldown > 0 ? C.muted : C.accentText, fontSize: 15, fontWeight: "700" }}>
              {cooldown > 0 ? t("auth.resendIn", { s: cooldown }) : t("auth.resend")}
            </Text>
          </Pressable>
        </View>
      )}

      <Text
        style={{
          color: C.muted,
          fontSize: 12,
          textAlign: "center",
          opacity: 0.8,
        }}
      >
        {t("auth.shared")}
      </Text>
    </View>
  );
}
