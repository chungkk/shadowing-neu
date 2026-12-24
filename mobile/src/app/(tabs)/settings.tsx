import { useCallback, useMemo, useState } from "react";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Image } from "expo-image";
import Constants from "expo-constants";
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, Switch, View } from "react-native";
import { DISPLAY, Text } from "@/components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { styles } from "@/components/ui";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { Row, Section } from "@/components/SettingsList";
import { API_URL, type User } from "@/lib/api";
import { BrandBar } from "@/components/Brand";
import { useSwitchTheme } from "@/components/ThemeRoot";
import { useAuth } from "@/lib/auth";
import { openLegal } from "@/lib/legal";
import { C, R, STICKER, useScheme, useThemePref } from "@/lib/theme";
import { LANGS, useI18n } from "@/lib/i18n";
import { FORM_MAX, useLayout } from "@/lib/layout";
import { germanVoices } from "@/lib/speak";
import { loadDailyPrefs } from "@/lib/reminders";
import { showError } from "@/lib/dialogs";
import { finishedLessons } from "@/components/LessonCards";
import { useLibrary } from "@/lib/library";
import { useGrammar } from "@/lib/useGrammar";
import { GRAMMAR_ROADMAP, ROADMAP_ORDER, nextInRoadmap } from "@content/grammar/roadmap";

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

/** Thẻ đầu trang khi đã đăng nhập: ảnh · tên · email → Tài khoản */
function ProfileCard({ user }: { user: User }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/account" as Href)}
      accessibilityRole="button"
      accessibilityLabel={`${user.name}, ${t("acc.manage")}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: R.lg,
        ...STICKER,
        backgroundColor: pressed ? C.card2 : C.card,
      })}
    >
      <ProfileAvatar user={user} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 }} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={{ color: C.muted, fontSize: 14 }} numberOfLines={1}>
          {user.email}
        </Text>
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/** Thẻ đầu trang khi chưa đăng nhập: gọn một dòng, chạm → màn Đăng nhập */
function SignInCard() {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/login" as Href)}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: R.lg,
        ...STICKER,
        backgroundColor: pressed ? C.card2 : C.card,
      })}
    >
      <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 52, height: 52 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 18, fontWeight: "800", letterSpacing: -0.3 }}>{t("loginOrRegister")}</Text>
        <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{t("set.signInSub")}</Text>
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/** Dòng "Bài đã học xong · số bài" (chỉ khi đã đăng nhập: khách không có tiến độ trên server) */
function FinishedRow() {
  const { t } = useI18n();
  const { all, ownLessons, progressOf, progressReady } = useLibrary();
  const n = useMemo(() => finishedLessons([...all, ...ownLessons], progressOf).length, [all, ownLessons, progressOf]);
  return <Row first icon="checkmark.circle" title={t("finished.title")} value={progressReady || n ? String(n) : undefined} onPress={() => router.push("/finished" as Href)} />;
}

/** Học của tôi: Bài đã học xong · Ngữ pháp (tiến độ trình độ đang học dở theo lộ trình) · Từ vựng (sổ từ, bộ từ) — chuyển từ trang Tiếng Đức sang đây */
function LearnSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  const { done } = useGrammar();
  const next = nextInRoadmap(done);
  const step = GRAMMAR_ROADMAP.find((s) => next && s.slugs.includes(next));
  const slugs = step?.slugs ?? ROADMAP_ORDER;
  const count = `${slugs.filter((s) => done.has(s)).length}/${slugs.length}`;
  return (
    <Section>
      {user && <FinishedRow />}
      <Row first={!user} icon="text.book.closed" title={t("lessons.grammar")} value={step ? `${step.level} · ${count}` : count} onPress={() => router.push("/grammar")} />
      <Row icon="character.book.closed" title={t("tabs.vocab")} value={t("lessons.vocabSub")} onPress={() => router.push("/vocab")} />
    </Section>
  );
}

/** Cài đặt của bạn (theo tài khoản / việc học): Tự lưu từ đã tra · Nhắc học (cần tài khoản) · Lái xe & LiD */
function MineSection({ user }: { user: User | null }) {
  const { t } = useI18n();
  const { setVocabAutoSave } = useAuth();
  const [remind, setRemind] = useState<string | null>(null);

  // Tải lại mỗi lần mở tab: vừa đổi giờ nhắc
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

  // Tải lại mỗi lần mở tab: vừa tải giọng đọc trong Cài đặt máy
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
    <Section>
      <Row first icon="bubble.left" title={t("set.feedbackAll")} onPress={() => router.push("/feedback")} />
      <Row icon="questionmark.circle" title={t("legal.support")} external onPress={() => openLegal("support")} />
      <Row icon="hand.raised" title={t("set.sectionLegal")} onPress={() => router.push("/privacy")} />
    </Section>
  );
}

export default function SettingsScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const { tablet } = useLayout();
  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          width: "100%",
          maxWidth: FORM_MAX,
          alignSelf: "center",
          padding: 16,
          paddingTop: tablet ? 40 : 16,
          gap: 24,
          paddingBottom: 120, // chừa chỗ cho thanh tab nổi
        }}
      >
        {ready && (
          <>
            {user ? <ProfileCard key={user.id} user={user} /> : <SignInCard />}
            <LearnSection user={user} />
            <MineSection user={user} />
            <AppSection />
            <HelpSection />
            {user?.role === "admin" && (
              <Section>
                <Row first icon="gearshape.2" title={t("admin.section")} onPress={() => router.push("/admin")} />
              </Section>
            )}
          </>
        )}
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={{ color: C.muted, fontSize: 12 }}>HalloVN {Constants.expoConfig?.version}</Text>
          {__DEV__ && <Text style={{ color: C.muted, fontSize: 12 }}>Server: {API_URL}</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
