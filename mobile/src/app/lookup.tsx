import { Stack, router } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useState } from "react";
import { ActivityIndicator, Keyboard, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { WordHits, useWordHits } from "@/components/WordHits";
import { Input, styles } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { C } from "@/lib/theme";

/**
 * Tra từ (mở từ Tiện ích): gõ tiếng Đức hoặc tiếng Việt, gợi ý lấy từ các bộ từ; chọn từ → màn /sentences (nghĩa + mọi câu có từ đó, như Shadowing).
 * Từ tiếng Đức không có trong bộ từ vẫn tra được (dòng "Tra …" hoặc phím Tìm).
 */
export default function LookupScreen() {
  const { t } = useI18n();
  const headerHeight = useHeaderHeight();
  const [query, setQuery] = useState("");
  const hits = useWordHits(query);
  const open = (word: string) => {
    Keyboard.dismiss();
    router.push({ pathname: "/sentences", params: { q: word } });
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t("lookup.title") }} />
      {/* Ô tìm nằm ngoài phần cuộn: ẩn bàn phím để mở bảng từ làm danh sách trôi lên, ô tìm trong đó sẽ bị thanh tiêu đề che */}
      <View style={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", paddingHorizontal: 16, paddingTop: headerHeight + 12, paddingBottom: 12 }}>
        <Input
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => hits.typed && open(hits.typed)}
          placeholder={t("vocab.lookup")}
          autoFocus
          selectTextOnFocus // tra xong chạm lại ô là gõ đè từ mới
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          maxLength={80} // giới hạn của server
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", paddingHorizontal: 16, gap: 12, paddingBottom: 48 }}
      >
        {!hits.q && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20, marginHorizontal: 4 }}>{t("lookup.hint")}</Text>}
        <WordHits {...hits} look={open} />
        {hits.loading && <ActivityIndicator color={C.accentText} />}
        {hits.empty && hits.vi && <Text style={{ color: C.muted, fontSize: 14, textAlign: "center" }}>{t("vocab.notFound", { q: hits.q })}</Text>}
      </ScrollView>
    </View>
  );
}
