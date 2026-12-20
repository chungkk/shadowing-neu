import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Sentence } from "./LessonMatchList";
import { SourceLine } from "./SentenceSource";
import { Text } from "./Text";
import { Button, Input, Label } from "./ui";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { speakGerman } from "@/lib/speak";
import { C, R } from "@/lib/theme";
import { lineKey, useSentenceSearch, type SentenceResult } from "@/lib/useSentenceSearch";

type DeckHit = { word: string; gender: string; plural: string; meaning: string; deckLevel: string };

const FIRST = 4; // số bài học / video hiện ngay dưới ô tra; còn lại xem ở màn Tra câu

/** Câu thật có từ này (bài học + video / podcast kho câu): chạm câu → màn Tra câu phát đúng câu đó, rồi lần lượt các câu sau */
function SentenceMatches({ q, data }: { q: string; data: SentenceResult }) {
  const { t } = useI18n();
  const open = (at?: string) => router.push({ pathname: "/sentences", params: at ? { q, at } : { q } });
  return (
    <View style={{ gap: 8 }}>
      <Label>{t("sent.inVideos", { n: data.sources, s: data.sentences, word: data.word })}</Label>
      <Button
        title={t("sent.playAll", { n: data.sentences })}
        variant="soft"
        icon={<SymbolView name="play.fill" size={14} tintColor={C.accentText} />}
        onPress={() => open()}
      />
      <View style={{ borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
        {data.items.slice(0, FIRST).map((s, i) => (
          <Pressable
            key={lineKey(s, s)}
            onPress={() => open(lineKey(s, s))}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: C.border,
              backgroundColor: pressed ? C.card2 : C.card,
            })}
          >
            <SymbolView name="play.circle" size={20} tintColor={C.accentText} />
            <View style={{ flex: 1, gap: 5 }}>
              <View style={{ flexDirection: "row" }}>
                <Sentence de={s.de} />
              </View>
              <SourceLine source={s} />
            </View>
          </Pressable>
        ))}
      </View>
      {data.sources > FIRST && (
        <Pressable onPress={() => open()} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "center", paddingVertical: 6 }}>
          <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("sent.seeAll", { n: data.sources })}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Ô tra từ đầu màn Từ vựng: nghĩa trong các bộ từ (chạm để nghe) + câu thật có từ này trong bài học / video / podcast */
export function WordSearch() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [decks, setDecks] = useState<{ q: string; items: DeckHit[] } | null>(null);
  const q = query.trim().length >= 2 ? query.trim() : "";
  const lessons = useSentenceSearch(q, 300);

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
      {!!matches?.items.length && <SentenceMatches q={q} data={matches} />}
      {!!q && !loading && !words.length && !matches?.items.length && (
        <Text style={{ color: lessons.error ? C.redText : C.muted, fontSize: 14, textAlign: "center" }}>{lessons.error ?? t("vocab.notFound", { q })}</Text>
      )}
    </View>
  );
}
