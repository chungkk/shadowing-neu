import { useEffect } from "react";
import { Stack, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { AuthForm } from "@/components/AuthForm";
import { Text } from "@/components/Text";
import { styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { openLegal } from "@/lib/legal";
import { C } from "@/lib/theme";

/** Dưới form: đồng ý Điều khoản + Chính sách (chạm để đọc) */
function Consent() {
  const { t } = useI18n();
  const link = (doc: "terms" | "privacy", label: string) => (
    <Text style={{ color: C.accentText, fontWeight: "700" }} onPress={() => openLegal(doc)} accessibilityRole="link">
      {label}
    </Text>
  );
  return (
    <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, textAlign: "center", marginHorizontal: 14 }}>
      {t("set.consentPre")}
      {link("terms", t("set.terms"))}
      {t("set.consentAnd")}
      {link("privacy", t("set.privacyPolicy"))}
      {t("set.consentPost")}
    </Text>
  );
}

/** Đăng nhập / tạo tài khoản (modal) — mở từ thẻ ở Cài đặt và mọi chỗ cần tài khoản; đăng nhập xong tự đóng */
export default function LoginScreen() {
  const { user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    if (!user) return;
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }, [user]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "",
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("close")}>
              <SymbolView name="xmark" size={18} weight="bold" tintColor={C.muted} />
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "android"} style={{ flex: 1 }}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 20, paddingBottom: 48 }}
        >
          <AuthForm />
          <Consent />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
