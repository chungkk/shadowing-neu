import { useCallback, useState } from "react";
import Constants from "expo-constants";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { ActionSheetIOS, Alert, Platform, ScrollView, Switch, View } from "react-native";
import { Row, Section } from "@/components/SettingsList";
import { useSwitchTheme } from "@/components/ThemeRoot";
import { Text } from "@/components/Text";
import { styles } from "@/components/ui";
import { API_URL, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showError } from "@/lib/dialogs";
import { LANGS, useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { openLegal } from "@/lib/legal";
import { loadDailyPrefs } from "@/lib/reminders";
import { germanVoices } from "@/lib/speak";
import { C, useScheme, useThemePref } from "@/lib/theme";

/** Chọn 1 trong vài giá trị: action sheet gốc của iOS / hộp thoại trên Android */
function pick<T extends string>(title: string, options: readonly (readonly [T, string])[], cancel: string, onPick: (v: T) => void) {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...options.map(([, l]) => l), cancel], cancelButtonIndex: options.length },
      (i) => i < options.length && onPick(options[i][0]),
    );
  } else {
    Alert.alert(title, undefined, options.map(([v, l]) => ({ text: l, onPress: () => onPick(v) })), { cancelable: true });
  }
}

/** Cài đặt của bạn (theo tài khoản / việc học): Tự lưu từ đã tra · Nhắc học (cần tài khoản) · Lái xe & LiD */
function MineSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  const { setVocabAutoSave } = useAuth();
  const [remind, setRemind] = useState<string | null>(null);

  // Tải lại mỗi lần quay lại màn: vừa đổi giờ nhắc
  useFocusEffect(
    useCallback(() => {
      loadDailyPrefs().then((p) => setRemind(p.on ? `${String(p.hour).padStart(2, "0")}:00` : t("remind.off")));
    }, [t]),
  );

  return (
    <Section title={t("set.sectionMine")}>
      {user && (
        <Row
          first
          icon="bookmark"
          title={t("word.autoSave")}
          subtitle={t("word.autoSaveSub")}
          chevron={false}
          trailing={
            <Switch
              value={!!user.vocabAutoSave}
              onValueChange={(on) => setVocabAutoSave(on).catch((e) => showError(e, t("player.saveFailed")))}
              accessibilityLabel={t("word.autoSave")}
              style={{ alignSelf: "center" }}
            />
          }
        />
      )}
      {user && <Row icon="bell" title={t("remind.section")} value={remind ?? undefined} onPress={() => router.push("/reminders" as Href)} />}
      <Row first={!user} icon="car" title={t("acc.learnPrefs")} onPress={() => router.push("/quiz/settings")} />
    </Section>
  );
}

/** Ứng dụng (thiết lập chung của app): Giao diện · Ngôn ngữ — mỗi dòng chỉ hiện giá trị, chạm để đổi */
function AppSection() {
  const { lang, t } = useI18n();
  const { changeLang } = useAuth();
  const scheme = useScheme();
  const themePref = useThemePref();
  const switchTheme = useSwitchTheme();
  const [noVoice, setNoVoice] = useState(false);

  // Tải lại mỗi lần quay lại màn: vừa tải giọng đọc trong Cài đặt máy
  useFocusEffect(
    useCallback(() => {
      germanVoices(true).then((v) => setNoVoice(v.length === 0));
    }, []),
  );

  const themes = [
    ["system", t("theme.system")],
    ["light", t("theme.light")],
    ["dark", t("theme.dark")],
  ] as const;
  return (
    <Section title={t("set.sectionApp")} footer={noVoice ? t("voice.none") : undefined}>
      <Row
        first
        icon={scheme === "dark" ? "moon" : "sun.max"}
        title={t("theme.title")}
        value={themes.find(([v]) => v === themePref)?.[1]}
        onPress={() => pick(t("theme.title"), themes, t("cancel"), switchTheme)}
      />
      <Row
        icon="globe"
        title={t("acc.language")}
        value={LANGS.find((l) => l.code === lang)?.label}
        onPress={() => pick(t("acc.language"), LANGS.map((l) => [l.code, l.label] as const), t("cancel"), changeLang)}
      />
    </Section>
  );
}

/** Trợ giúp: góp ý & báo lỗi (chọn loại trong màn góp ý) · FAQ · quyền riêng tư & pháp lý (gồm Chính sách, Điều khoản, Impressum) */
function HelpSection() {
  const { t } = useI18n();
  return (
    <Section title={t("more.help")}>
      <Row first icon="bubble.left" title={t("set.feedbackAll")} onPress={() => router.push("/feedback")} />
      <Row icon="questionmark.circle" title={t("legal.support")} external onPress={() => openLegal("support")} />
      <Row icon="hand.raised" title={t("set.sectionLegal")} onPress={() => router.push("/privacy")} />
    </Section>
  );
}

/** Cài đặt (mở từ tab Thêm): việc học của bạn · giao diện, ngôn ngữ · trợ giúp · phiên bản */
export default function SettingsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("tabs.settings") }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 24, paddingBottom: 48 }}>
        {ready && (
          <>
            <MineSection user={user} />
            <AppSection />
            <HelpSection />
          </>
        )}
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={{ color: C.muted, fontSize: 12 }}>HalloVN {Constants.expoConfig?.version}</Text>
          {__DEV__ && <Text style={{ color: C.muted, fontSize: 12 }}>Server: {API_URL}</Text>}
        </View>
      </ScrollView>
    </View>
  );
}
