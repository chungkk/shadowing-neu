import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { LessonMatchList } from "./LessonMatchList";
import { Text } from "./Text";
import { Input, Label } from "./ui";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { speakGerman } from "@/lib/speak";
import { C, R } from "@/lib/theme";
import { useLessonSearch } from "@/lib/useLessonSearch";

type DeckHit = { word: string; gender: string; plural: string; meaning: string; deckLevel: string };

/** Ô tra từ đầu màn Từ vựng: nghĩa trong các bộ từ (chạm để nghe) + các bài học có từ này trong lời thoại */
export function WordSearch() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [decks, setDecks] = useState<{ q: string; items: DeckHit[] } | null>(null);
  const q = query.trim().length >= 2 ? query.trim() : "";
  const lessons = useLessonSearch(q, { delay: 300 });

  useEffect(() => {
    if (!q) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<{ items: DeckHit[] }>(`/vocab/search?q=${encodeURIComponent(q)}`).then(
        (r) => alive && setDecks({ q, items: r.items }),
        () => alive && setDecks({ q, items: [] }),
      );
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q]);

  const words = q && decks?.q === q ? decks.items : [];
  const matches = lessons.data;
  const loading = !!q && (decks?.q !== q || (!matches && !lessons.error));
  return (
    <View style={{ gap: 12 }}>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={t("vocab.lookup")}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      {loading && !words.length && !matches && <ActivityIndicator color={C.accentText} />}
      {words.length > 0 && <Label>{t("word.inDecks")}</Label>}
      {words.length > 0 && (
        <View style={{ borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
          {words.map((w, i) => {
            const phrase = /^(der|die|das)$/.test(w.gender) ? `${w.gender} ${w.word}` : w.word;
            return (
              <Pressable
                key={`${phrase}-${i}`}
                onPress={() => void speakGerman(phrase)}
                onLongPress={() => void speakGerman(phrase, { slow: true })}
                accessibilityRole="button"
                accessibilityHint={t("vocab.listen")}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: C.border,
                  backgroundColor: pressed ? C.card2 : C.card,
                })}
              >
                <SymbolView name="speaker.wave.2" size={15} tintColor={C.accentText} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{phrase}</Text>
                  <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{w.meaning}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {!!matches?.items.length && (
        <View style={{ gap: 8 }}>
          <Label>{t("word.lessonsTitle", { n: matches.lessons, s: matches.sentences, word: matches.word })}</Label>
          <LessonMatchList key={matches.word} matches={matches} first={4} />
        </View>
      )}
      {!!q && !loading && !words.length && !matches?.items.length && (
        <Text style={{ color: lessons.error ? C.redText : C.muted, fontSize: 14, textAlign: "center" }}>{lessons.error ?? t("vocab.notFound", { q })}</Text>
      )}
    </View>
  );
}
