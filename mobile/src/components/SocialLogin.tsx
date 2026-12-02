import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "./Text";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { C, isDark } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { apple, clearCachedAppleName, googleAvailable, signInWithApple, signInWithGoogle, type SocialResult } from "@/lib/social";

/** Đăng nhập nhanh bằng Apple / Google (tự tạo tài khoản lần đầu) — ẩn nếu máy / bản build không hỗ trợ */
export function SocialLogin({ onError }: { onError: (message: string) => void }) {
  const { oauthLogin } = useAuth();
  const { t } = useI18n();
  const [appleOk, setAppleOk] = useState(false);
  const [busy, setBusy] = useState<"apple" | "google" | null>(null);
  const busyRef = useRef(false);
  const showGoogle = googleAvailable();

  useEffect(() => {
    apple?.isAvailableAsync().then(setAppleOk, () => {});
  }, []);

  if (!appleOk && !showGoogle) return null;

  const run = async (provider: "apple" | "google", get: () => Promise<SocialResult>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    onError("");
    setBusy(provider);
    try {
      const r = await get();
      if (r) {
        await oauthLogin(provider, r.idToken, { name: r.name, authorizationCode: r.authorizationCode });
        await clearCachedAppleName(r.appleNameKey);
      }
    } catch (e) {
      // Lỗi từ server đã có thông báo dễ hiểu; lỗi SDK (mã kỹ thuật) → thông báo chung
      onError(e instanceof ApiError ? e.message : t("auth.socialFailed"));
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }}>{t("auth.or")}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      </View>

      {appleOk && apple && (
        <View
          pointerEvents={busy ? "none" : "auto"}
          style={{ height: 52, borderRadius: 12, overflow: "hidden", backgroundColor: isDark() ? "#fff" : "#000", opacity: busy === "google" ? 0.6 : 1 }}
        >
          {busy === "apple" ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator color={isDark() ? "#000" : "#fff"} />
            </View>
          ) : (
            <apple.AppleAuthenticationButton
              buttonType={apple.AppleAuthenticationButtonType.CONTINUE}
              // HIG: nút đen trên nền sáng, nút trắng trên nền tối
              buttonStyle={isDark() ? apple.AppleAuthenticationButtonStyle.WHITE : apple.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={12}
              style={{ width: "100%", height: "100%" }}
              onPress={() => run("apple", signInWithApple)}
            />
          )}
        </View>
      )}

      {showGoogle && (
        <Pressable
          onPress={() => run("google", signInWithGoogle)}
          disabled={!!busy}
          accessibilityRole="button"
          accessibilityLabel={t("auth.google")}
          accessibilityState={{ busy: busy === "google", disabled: !!busy }}
          style={({ pressed }) => ({
            height: 52,
            borderRadius: 12,
            backgroundColor: "#fff",
            borderWidth: 1.5,
            borderColor: "#dadce0",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: busy === "apple" ? 0.6 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          {busy === "google" ? (
            <ActivityIndicator color="#000" />
          ) : (
            <>
              <Image source={require("@/assets/images/google-g.svg")} style={{ width: 20, height: 20 }} />
              <Text style={{ color: "#1f1f1f", fontSize: 17, fontWeight: "600" }}>{t("auth.google")}</Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}
