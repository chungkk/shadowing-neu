import { router, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mascot } from "@/components/Mascot";
import { Text } from "@/components/Text";
import { IconBubble, LevelBadge, pressScale, styles } from "@/components/ui";
import { initAds } from "@/lib/ads";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { LANGS, useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { finishWelcome, type Goal } from "@/lib/onboarding";
import { C, R, STICKER } from "@/lib/theme";

function Choice({ icon, level, title, sub, onPress }: { icon?: SFSymbol; level?: string; title: string; sub?: string; onPress: () => void }) {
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
      {icon && <IconBubble name={icon} />}
      {level && <LevelBadge level={level} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 17, fontWeight: "700" }}>{title}</Text>
        {!!sub && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{sub}</Text>}
      </View>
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

/** Lần mở app đầu tiên (xem +native-intent): muốn học gì → trình độ → vào đúng chỗ. Bỏ qua được, không bắt đăng nhập, không xin quyền */
export default function WelcomeScreen() {
  const { t, lang } = useI18n();
  const { user, changeLang } = useAuth();
  const [askLevel, setAskLevel] = useState(false);
  const other = LANGS.find((l) => l.code !== lang)!;

  const finish = (goal?: Goal, level?: string) => {
    finishWelcome(goal, level);
    // Luôn đặt trang chủ ở dưới để màn Lái xe / LiD có nút quay lại
    router.replace("/");
    if (goal === "laixe") router.push("/laixe");
    if (goal === "lid") router.push("/lid");
    setTimeout(initAds, 1200); // chuyển màn xong mới hiện form đồng ý quảng cáo
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20 }}>
        {askLevel ? <TextButton label={t("welcome.back")} onPress={() => setAskLevel(false)} /> : <TextButton label={other.label} onPress={() => changeLang(other.code)} />}
        <TextButton label={t("welcome.skip")} onPress={() => finish()} />
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 20, gap: 24 }}>
        <View style={{ gap: 8 }}>
          <Mascot size={88} animated />
          <Text accessibilityRole="header" style={styles.h1}>
            {t(askLevel ? "welcome.levelTitle" : "welcome.goalTitle")}
          </Text>
          <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22 }}>{t(askLevel ? "welcome.levelSub" : "welcome.goalSub")}</Text>
        </View>
        {askLevel ? (
          <View key="level" style={{ gap: 10 }}>
            <Choice level="A1" title={t("welcome.a1")} onPress={() => finish("de", "A1")} />
            <Choice level="A2" title={t("welcome.a2")} onPress={() => finish("de", "A2")} />
            <Choice level="B1" title={t("welcome.b1")} onPress={() => finish("de", "B1")} />
            <Choice level="B2" title={t("welcome.b2")} onPress={() => finish("de", "B2")} />
          </View>
        ) : (
          <View key="goal" style={{ gap: 10 }}>
            <Choice icon="book.fill" title={t("welcome.goalDe")} sub={t("welcome.goalDeSub")} onPress={() => setAskLevel(true)} />
            <Choice icon="car.fill" title={t("welcome.goalLaixe")} sub={t("welcome.goalLaixeSub")} onPress={() => finish("laixe")} />
            <Choice icon="building.columns.fill" title={t("welcome.goalLid")} sub={t("welcome.goalLidSub")} onPress={() => finish("lid")} />
          </View>
        )}
        {!user && !askLevel && (
          <View style={{ alignItems: "center" }}>
            <TextButton label={t("welcome.haveAccount")} onPress={() => router.push("/login" as Href)} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
