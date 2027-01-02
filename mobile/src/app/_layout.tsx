import { setAudioModeAsync } from "expo-audio";
import { DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mascot } from "@/components/Mascot";
import { StreakToast } from "@/components/Points";
import { ReminderSync } from "@/components/ReminderSync";
import { StudyTodayBanner } from "@/components/StudyTodayBanner";
import { DISPLAY, Text } from "@/components/Text";
import { ThemeRoot } from "@/components/ThemeRoot";
import { initAds } from "@/lib/ads";
import { AuthProvider } from "@/lib/auth";
import { welcomeOpened } from "@/lib/onboarding";
import { currentLang, I18nProvider } from "@/lib/i18n";
import { C, isDark } from "@/lib/theme";

/** Màn khôi phục khi có lỗi render bất ngờ (tránh văng/trắng màn trên bản App Store) */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const de = currentLang() === "de";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
      <Mascot size={88} />
      <Text style={{ fontFamily: DISPLAY, fontSize: 20, fontWeight: "800", color: C.text, textAlign: "center" }}>
        {de ? "Etwas ist schiefgelaufen" : "Đã có sự cố xảy ra"}
      </Text>
      <Text style={{ color: C.muted, fontSize: 14, textAlign: "center", maxWidth: 340, lineHeight: 20 }}>
        {__DEV__ && error?.message
          ? error.message
          : de
            ? "Bitte versuche es noch einmal."
            : "Vui lòng thử lại nhé."}
      </Text>
      <Pressable
        onPress={() => void retry()}
        accessibilityRole="button"
        style={({ pressed }) => ({
          backgroundColor: C.buttonBg,
          paddingHorizontal: 24,
          paddingVertical: 12,
          borderRadius: 12,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ color: C.onAccent, fontWeight: "700", fontSize: 15 }}>{de ? "Erneut versuchen" : "Thử lại"}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

/** Dựng lại khi đổi giao diện (ThemeRoot), nên đọc màu trực tiếp ở đây */
function AppStack() {
  const theme = {
    ...DefaultTheme,
    dark: isDark(),
    colors: { ...DefaultTheme.colors, background: C.background, card: C.card, primary: C.accentText, text: C.text, border: C.border },
  };
  return (
    <ThemeProvider value={theme}>
      <Stack
        screenOptions={{
          headerTintColor: C.link,
          headerTitleStyle: { color: C.text, fontFamily: DISPLAY, fontWeight: "800" },
          headerBackButtonDisplayMode: "minimal",
          // Không đặt thì màn con lấy màu chữ thanh trạng thái theo máy: máy nền tối + app nền sáng = chữ trắng trên nền kem
          statusBarStyle: isDark() ? "light" : "dark",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="lesson/[id]" options={{ title: "" }} />
        <Stack.Screen name="store" options={{ title: "" }} />
        <Stack.Screen name="channel" options={{ title: "" }} />
        <Stack.Screen name="finished" options={{ title: "" }} />
        <Stack.Screen name="admin/index" options={{ title: "" }} />
        <Stack.Screen name="admin/users" options={{ title: "" }} />
        <Stack.Screen name="admin/lessons" options={{ title: "" }} />
        <Stack.Screen name="admin/feedback" options={{ title: "" }} />
        <Stack.Screen name="admin/health" options={{ title: "" }} />
        <Stack.Screen name="admin/podcasts/index" options={{ title: "" }} />
        <Stack.Screen name="admin/podcasts/[id]" options={{ title: "" }} />
        <Stack.Screen name="review" options={{ title: "" }} />
        <Stack.Screen name="stats" options={{ title: "" }} />
        <Stack.Screen name="leaderboard" options={{ title: "" }} />
        <Stack.Screen name="vocab-add" options={{ title: "", presentation: "modal" }} />
        <Stack.Screen name="vocab" options={{ title: "" }} />
        <Stack.Screen name="sentences" options={{ title: "" }} />
        <Stack.Screen name="notebook" options={{ title: "" }} />
        <Stack.Screen name="deck/[slug]/index" options={{ title: "" }} />
        <Stack.Screen name="deck/[slug]/[topic]" options={{ title: "" }} />
        <Stack.Screen name="lookup" options={{ title: "" }} />
        <Stack.Screen name="settings" options={{ title: "" }} />
        <Stack.Screen name="account" options={{ title: "" }} />
        <Stack.Screen name="privacy" options={{ title: "" }} />
        <Stack.Screen name="quiz/run" options={{ title: "" }} />
        <Stack.Screen name="quiz/stats" options={{ title: "" }} />
        <Stack.Screen name="quiz/settings" options={{ title: "", presentation: "modal" }} />
        <Stack.Screen name="laixe/index" options={{ title: "" }} />
        <Stack.Screen name="laixe/learn" options={{ title: "" }} />
        <Stack.Screen name="laixe/bogen" options={{ title: "" }} />
        <Stack.Screen name="lid/index" options={{ title: "" }} />
        <Stack.Screen name="lid/learn" options={{ title: "" }} />
        <Stack.Screen name="grammar/index" options={{ title: "" }} />
        <Stack.Screen name="grammar/[slug]" options={{ title: "" }} />
        <Stack.Screen name="grammar/quiz/[slug]" options={{ title: "" }} />
        <Stack.Screen name="feedback" options={{ title: "", presentation: "modal" }} />
        <Stack.Screen name="login" options={{ title: "", presentation: "modal" }} />
        <Stack.Screen name="reminders" options={{ title: "" }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  // iOS: bật playsInSilentMode từ lúc mở app để video YouTube, âm thanh ôn tập và phát lại ghi âm vẫn có tiếng khi gạt nút Im lặng
  useEffect(() => {
    // expo-router tự gỡ màn chào bằng hàm bất đồng bộ, xếp chung hàng đợi với mọi module Expo: một việc bị iOS giữ lại (vd. dịch vụ
    // thông báo chưa sẵn sàng) là app đứng ở màn chào. hide() chạy đồng bộ nên không phải chờ hàng đợi đó
    requestAnimationFrame(() => SplashScreen.hide());
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: "mixWithOthers" }).catch(() => {});
    if (!welcomeOpened()) initAds(); // người mới: /welcome gọi sau khi trả lời xong, không đè form lên câu hỏi
  }, []);

  return (
    <I18nProvider>
      <AuthProvider>
        <ThemeRoot>
          <AppStack />
          <StreakToast />
          <StudyTodayBanner />
        </ThemeRoot>
        <ReminderSync />
      </AuthProvider>
    </I18nProvider>
  );
}
