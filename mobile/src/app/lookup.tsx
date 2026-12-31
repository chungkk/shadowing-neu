import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SentenceResults } from "@/components/SentenceResults";
import { Text } from "@/components/Text";
import { WordHits, useWordHits } from "@/components/WordHits";
import { WordSheet } from "@/components/WordSheet";
import { ErrorText, Input, Label } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX } from "@/lib/layout";
import { C } from "@/lib/theme";
import { useSentenceSearch } from "@/lib/useSentenceSearch";

const column = { width: "100%", maxWidth: CONTENT_MAX, alignSelf: "center" } as const;

/**
 * Tra từ (mở từ Tiện ích): gõ tiếng Đức hoặc tiếng Việt → nghĩa của từ + mọi câu có từ đó trong bài học, video, podcast (như /tra-cau trên web).
 * - Đang gõ: từ gợi ý, dưới là danh sách câu.
 * - Bấm Tìm / chọn từ / chạm một câu: dòng nghĩa + trình phát cố định ở trên, danh sách câu ở dưới.
 * Chạm dòng nghĩa → bảng giải thích của Shadowing (WordSheet).
 */
export default function LookupScreen() {
  const { t } = useI18n();
  const headerHeight = useHeaderHeight();
  const [query, setQuery] = useState("");
  const [typing, setTyping] = useState(true);
  const [picked, setPicked] = useState<{ q: string; word: string } | null>(null); // từ chọn trong gợi ý của từ khoá q
  const hits = useWordHits(query);
  const { q, items } = hits;

  // Từ dùng để tìm câu: từ đã chọn → từ đầu tiên khớp nghĩa (gõ tiếng Việt) → đúng chữ đang gõ
  const word = picked?.q === q ? picked.word : hits.vi ? (items[0]?.word ?? "") : q.length >= 2 ? q : "";
  const { data, error } = useSentenceSearch(word, 300);
  const best = items.filter((w) => w.word.toLowerCase() === word.toLowerCase());

  const look = (w: string) => {
    setPicked({ q, word: w });
    setTyping(false);
    hits.look(w);
  };

  const suggestions = <WordHits {...hits} look={look} first={3} />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={["bottom"]}>
      <Stack.Screen options={{ title: t("lookup.title") }} />
      {/* Ô tìm nằm ngoài phần cuộn: ẩn bàn phím để mở bảng từ làm danh sách trôi lên, ô tìm trong đó sẽ bị thanh tiêu đề che */}
      <View style={{ ...column, paddingHorizontal: 16, paddingTop: headerHeight + 12, paddingBottom: 12, gap: 10 }}>
        <Input
          value={query}
          onChangeText={setQuery}
          onFocus={() => setTyping(true)}
          onSubmitEditing={() => setTyping(false)}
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
        {/* Tra xong: chỉ giữ dòng của từ đang nghe (dạng chia, chữ bị Telex bỏ dấu: kèm từ gần nhất để vẫn thấy nghĩa); chạm ô tìm thì gợi ý hiện lại */}
        {!typing && !!word && !!data && <WordHits q={word} items={best.length ? best : items.slice(0, 1)} showTyped={!best.length} look={look} />}
      </View>
      {data ? (
        <SentenceResults
          key={word}
          q={word}
          data={data}
          listOnly={typing}
          hold={!!hits.sheet.word}
          onPick={() => setTyping(false)}
          header={
            typing ? (
              <View style={{ paddingHorizontal: 16, gap: 14 }}>
                {suggestions}
                {data.sentences > 0 && <Label>{t("lookup.sentences", { n: data.sentences, w: word })}</Label>}
              </View>
            ) : undefined
          }
        />
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ ...column, paddingHorizontal: 16, gap: 12, paddingBottom: 48 }}
        >
          {!q && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20, marginHorizontal: 4 }}>{t("lookup.hint")}</Text>}
          {suggestions}
          {(hits.loading || (!!word && !error)) && <ActivityIndicator color={C.accentText} />}
          <ErrorText>{error}</ErrorText>
          {hits.empty && hits.vi && <Text style={{ color: C.muted, fontSize: 14, textAlign: "center" }}>{t("vocab.notFound", { q })}</Text>}
        </ScrollView>
      )}
      <WordSheet {...hits.sheet} />
    </SafeAreaView>
  );
}
