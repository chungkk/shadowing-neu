import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mascot } from "@/components/Mascot";
import { Text } from "@/components/Text";
import { LevelBadge, pressScale, styles } from "@/components/ui";
import { initAds } from "@/lib/ads";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { LANGS, useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { finishWelcome } from "@/lib/onboarding";
import { C, R, STICKER } from "@/lib/theme";

function Choice({ level, title, onPress }: { level: string; title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      style={({ pressed }) => [
        { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, padding: 14, borderRadius: R.lg, ...STICKER, backgroundColor: pressed ? C.card2 : C.card },
        pressScale(pressed),
      ]}
    >
      <LevelBadge level={level} />
      <Text style={{ flex: 1, color: C.text, fontSize: 17, fontWeight: "700" }}>{title}</Text>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: C.accentText, fontSize: 15, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

const LEVELS = [
  { level: "A1", title: "welcome.a1" },
  { level: "A2", title: "welcome.a2" },
  { level: "B1", title: "welcome.b1" },
  { level: "B2", title: "welcome.b2" },
] as const;

/** Lần mở app đầu tiên (xem +native-intent): hỏi trình độ tiếng Đức → trang chủ. Bỏ qua được, không bắt đăng nhập, không xin quyền */
export default function WelcomeScreen() {
  const { t, lang } = useI18n();
  const { user, changeLang } = useAuth();
  const other = LANGS.find((l) => l.code !== lang)!;

  const finish = (level?: string) => {
    finishWelcome(level);
    router.replace("/");
    setTimeout(initAds, 1200); // chuyển màn xong mới hiện form đồng ý quảng cáo
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20 }}>
        <TextButton label={other.label} onPress={() => changeLang(other.code)} />
        <TextButton label={t("welcome.skip")} onPress={() => finish()} />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 20, gap: 24 }}>
        <View style={{ gap: 8 }}>
          <Mascot size={88} animated />
          <Text accessibilityRole="header" style={styles.h1}>
            {t("welcome.levelTitle")}
          </Text>
          <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22 }}>{t("welcome.levelSub")}</Text>
        </View>
        <View style={{ gap: 10 }}>
          {LEVELS.map((l) => (
            <Choice key={l.level} level={l.level} title={t(l.title)} onPress={() => finish(l.level)} />
          ))}
        </View>
        {!user && (
          <View style={{ alignItems: "center" }}>
            <TextButton label={t("welcome.haveAccount")} onPress={() => router.push("/login" as Href)} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
