import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { showError } from "@/lib/dialogs";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { C, R } from "@/lib/theme";
import { Text } from "./Text";
import { Button, ErrorText } from "./ui";

type Practice = { prompt: string; words: number; sentences: number };

const AIS = [
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];

/**
 * "Prompt AI" (chỉ người đã đăng nhập, giống web): chép câu lệnh luyện nói rồi mở Gemini / ChatGPT / Claude để dán vào.
 * Câu lệnh do server ghép (src/lib/gemini-prompt.ts của web), app chỉ hiện → sửa câu lệnh không cần ra bản app mới.
 * Chỉ gắn vào màn khi mở, nên lần nào mở cũng có từ / câu vừa lưu.
 */
export function PromptAiSheet({ lessonId, onClose }: { lessonId: number; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Practice | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    api<Practice>(`/lessons/${lessonId}/practice-prompt`).then(
      (r) => alive && setData(r),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [lessonId, tries]);
  const retry = () => {
    setError("");
    setTries((n) => n + 1);
  };
  const prompt = data?.prompt ?? "";

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setCopied(true);
      haptic.select();
      return true;
    } catch (e) {
      showError(e);
      return false;
    }
  };
  const openWith = async (url: string) => {
    if (await copy()) await Linking.openURL(url).catch(showError);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("close")} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.45)" }]} />
        <View
          style={{
            width: "100%",
            maxWidth: 640,
            maxHeight: "88%",
            alignSelf: "center",
            gap: 12,
            backgroundColor: C.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingTop: 20,
            paddingLeft: Math.max(insets.left, 20),
            paddingRight: Math.max(insets.right, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ flex: 1, color: C.text, fontSize: 17, fontWeight: "800" }}>{t("promptAi.title")}</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <Text style={{ color: C.accentText, fontWeight: "700" }}>{t("close")}</Text>
            </Pressable>
          </View>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{t("promptAi.how")}</Text>
          {error ? (
            <ErrorText>{error}</ErrorText>
          ) : !data ? (
            <ActivityIndicator color={C.accentText} />
          ) : (
            <>
              <Text style={{ color: C.text, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>
                {data.words + data.sentences > 0 ? t("promptAi.saved", { w: data.words, s: data.sentences }) : t("promptAi.none")}
              </Text>
              <ScrollView style={{ flexShrink: 1, maxHeight: 220, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.background }} contentContainerStyle={{ padding: 12 }}>
                <Text selectable style={{ color: C.text, fontSize: 13, lineHeight: 19 }}>
                  {prompt}
                </Text>
              </ScrollView>
            </>
          )}
          {error ? (
            <Button title={t("retry")} variant="primary" onPress={retry} />
          ) : (
            <>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {AIS.map((ai) => (
                  <Button key={ai.name} title={ai.name} variant="primary" disabled={!data} onPress={() => void openWith(ai.url)} style={{ flex: 1, paddingHorizontal: 6 }} />
                ))}
              </View>
              <Button title={copied ? t("promptAi.copied") : t("promptAi.copy")} variant="soft" disabled={!data} onPress={() => void copy()} />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
