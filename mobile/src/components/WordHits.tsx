import { SymbolView, type SFSymbol } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { api, type VocabItem } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { C, R, STICKER } from "@/lib/theme";
import { useLookup } from "@/lib/useLookup";
import { Text } from "./Text";

type DeckHit = { word: string; gender: string; meaning: string };

/** Có dấu riêng của tiếng Việt → người học đang tìm theo nghĩa, không phải gõ từ tiếng Đức */
const isVietnamese = (s: string) => /[ăđơưạảãấầẩẫậắằẳẵặẹẻẽếềểễệỉịĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i.test(s.normalize("NFC"));

/** Một từ có thể nằm trong nhiều bộ → chỉ giữ dòng đầu (server đã xếp bộ dễ trước); khác giống thì là từ khác (der / das See) */
const uniqueWords = (list: DeckHit[]) => {
  const seen = new Set<string>();
  return list.filter((w) => {
    const key = `${w.gender}|${w.word}`;
    return !seen.has(key) && !!seen.add(key);
  });
};

function HitRow({ icon, title, sub, first, onPress }: { icon: SFSymbol; title: string; sub?: string; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 54,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: C.line,
        backgroundColor: pressed ? C.card2 : "transparent",
      })}
    >
      <SymbolView name={icon} size={16} tintColor={C.accentText} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
        {!!sub && (
          <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }} numberOfLines={2}>
            {sub}
          </Text>
        )}
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/**
 * Tra từ gõ tay, dùng chung cho màn Tra từ và ô tìm ở màn Từ vựng: gợi ý từ các bộ từ + mở bảng giải thích của Shadowing.
 * `sheet`: props cho <WordSheet {...sheet} /> · `changed`: đã lưu / bỏ lưu từ nào chưa.
 */
export function useWordHits(query: string) {
  const { user } = useAuth();
  const uid = user?.id;
  const { open, sheet, changed, addSaved } = useLookup([]);
  const [hits, setHits] = useState<{ q: string; items: DeckHit[] } | null>(null);
  const q = query.trim().replace(/\s+/g, " ");
  const searchable = q.length >= 2;

  // Từ đã có trong sổ → bảng hiện sẵn dấu "đã lưu". Lỗi thì thôi, vẫn tra được
  const addRef = useRef(addSaved);
  useEffect(() => {
    if (uid === undefined) return;
    let alive = true;
    api<{ vocab: VocabItem[] }>("/vocab").then(
      (r) => alive && addRef.current(r.vocab),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [uid]);

  useEffect(() => {
    if (!searchable) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<{ items: DeckHit[] }>(`/vocab/search?q=${encodeURIComponent(q)}`).then(
        (r) => alive && setHits({ q, items: r.items }),
        () => alive && setHits({ q, items: [] }),
      );
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, searchable]);

  const ready = searchable && hits?.q === q;
  const items = ready ? uniqueWords(hits.items) : [];
  const vi = isVietnamese(q);
  const exact = items.find((w) => w.word.toLowerCase() === q.toLowerCase());
  const showTyped = !!q && !vi && !exact;

  const look = (word: string) => {
    Keyboard.dismiss();
    open(word, "");
  };
  // "haus" → lấy cách viết đúng trong bộ từ ("Haus"); gõ tiếng Việt → từ gợi ý đầu tiên
  const submit = () => {
    const word = exact?.word ?? (vi ? items[0]?.word : q);
    if (word) look(word);
  };

  return {
    q,
    vi,
    items,
    showTyped,
    loading: searchable && !ready,
    empty: ready && !items.length,
    look,
    submit,
    sheet: { ...sheet, autoSave: !!user?.vocabAutoSave },
    changed,
  };
}

/**
 * Danh sách gợi ý: "Tra …" (từ không có trong bộ từ) + các từ khớp; chạm → mở bảng giải thích.
 * `first`: chỉ hiện chừng ấy từ khớp, còn lại sau nút "Xem thêm".
 */
export function WordHits({ q, items, showTyped, look, first }: Pick<ReturnType<typeof useWordHits>, "q" | "items" | "showTyped" | "look"> & { first?: number }) {
  const { t } = useI18n();
  const [allFor, setAllFor] = useState<string | null>(null); // đã bấm "Xem thêm" cho từ khoá này
  const cut = first !== undefined && allFor !== q && items.length > first + 1; // dư đúng 1 từ thì hiện luôn
  const shown = cut ? items.slice(0, first) : items;
  if (!showTyped && !items.length) return null;
  return (
    <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, overflow: "hidden" }}>
      {showTyped && <HitRow first icon="magnifyingglass" title={t("lookup.typed", { q })} onPress={() => look(q)} />}
      {shown.map((w, i) => (
        <HitRow
          key={`${w.word}-${i}`}
          first={i === 0 && !showTyped}
          icon="character.book.closed"
          title={/^(der|die|das)$/.test(w.gender) ? `${w.gender} ${w.word}` : w.word}
          sub={w.meaning}
          onPress={() => look(w.word)}
        />
      ))}
      {cut && (
        <Pressable
          onPress={() => setAllFor(q)}
          accessibilityRole="button"
          style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 42, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: pressed ? C.card2 : "transparent" })}
        >
          <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("lookup.more", { n: items.length - shown.length })}</Text>
        </Pressable>
      )}
    </View>
  );
}
