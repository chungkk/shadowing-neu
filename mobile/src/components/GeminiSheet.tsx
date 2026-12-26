import * as Clipboard from "expo-clipboard";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buildGeminiPrompt, sentencesOfLesson, wordsOfLesson, type PromptWord } from "@shared/gemini-prompt";
import { isSentence } from "@shared/review";
import { api, type VocabItem } from "@/lib/api";
import { showError } from "@/lib/dialogs";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { C, R } from "@/lib/theme";
import { Text } from "./Text";
import { Button, ErrorText } from "./ui";

/**
 * "Luyện nói với Gemini" (chỉ người đã đăng nhập, giống web): ghép câu lệnh + từ / câu đã lưu trong bài + phụ đề
 * → chép rồi dán vào Gemini. Chỉ gắn vào màn khi mở, nên lần nào mở cũng tải lại từ / câu vừa lưu.
 */
export function GeminiSheet({ title, level, texts, sourceUrl, onClose }: { title: string; level?: string; texts: string[]; sourceUrl: string; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<{ words: PromptWord[]; sentences: string[] } | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([api<{ vocab: VocabItem[] }>("/vocab"), api<{ stars: { text: string }[] }>("/stars")])
      .then(([{ vocab }, { stars }]) => {
        if (alive) setItems({ words: wordsOfLesson(vocab.filter((v) => !isSentence(v)), sourceUrl), sentences: sentencesOfLesson(stars, texts) });
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(t("gemini.loadFailed", { e: e.message }));
        setItems({ words: [], sentences: [] });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` chỉ dùng cho câu báo lỗi, đổi ngôn ngữ không cần tải lại
  }, [sourceUrl, texts]);

  const prompt = useMemo(() => (items ? buildGeminiPrompt({ title, level, texts, ...items }) : ""), [items, title, level, texts]);
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setCopied(true);
      haptic.select();
    } catch (e) {
      showError(e);
    }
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
            <Text style={{ flex: 1, color: C.text, fontSize: 17, fontWeight: "800" }}>{t("gemini.title")}</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <Text style={{ color: C.accentText, fontWeight: "700" }}>{t("close")}</Text>
            </Pressable>
          </View>
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{t("gemini.how")}</Text>
          {!items ? (
            <ActivityIndicator color={C.accentText} />
          ) : (
            !error && (
              <Text style={{ color: C.text, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>
                {items.words.length + items.sentences.length > 0 ? t("gemini.saved", { w: items.words.length, s: items.sentences.length }) : t("gemini.none")}
              </Text>
            )
          )}
          {!!error && <ErrorText>{error}</ErrorText>}
          <ScrollView style={{ flexShrink: 1, maxHeight: 220, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.background }} contentContainerStyle={{ padding: 12 }}>
            <Text selectable style={{ color: C.text, fontSize: 13, lineHeight: 19 }}>
              {prompt}
            </Text>
          </ScrollView>
          <Button title={copied ? t("gemini.copied") : t("gemini.copy")} variant={copied ? "soft" : "primary"} disabled={!items} onPress={() => void copy()} />
          <Button title={t("gemini.open")} variant={copied ? "primary" : "plain"} onPress={() => Linking.openURL("https://gemini.google.com/app").catch(showError)} />
        </View>
      </View>
    </Modal>
  );
}
