import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "./Text";
import { ErrorText, LevelBadge } from "./ui";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { C, R } from "@/lib/theme";
import type { LessonMatch, LessonMatches } from "@/lib/useLessonSearch";

type Open = (go: () => void) => void;

/** Câu có từ tìm được bọc **…** → tô đậm */
export function Sentence({ de, size = 15 }: { de: string; size?: number }) {
  return (
    <Text style={{ flex: 1, color: C.text, fontSize: size, lineHeight: size + 7, fontWeight: size > 14 ? "600" : "400" }}>
      {de.split(/\*\*(.+?)\*\*/g).map((part, k) =>
        k % 2 ? (
          <Text key={k} style={{ color: C.accentText, fontWeight: "800" }}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

/** 1 bài: câu tiêu biểu + tên bài; có nhiều câu thì mở ra xem hết. Chạm câu nào → mở bài đúng câu đó (đếm từ 1, giống ?cau= trên web) */
function Row({ m, line, open }: { m: LessonMatch; line: boolean; open: Open }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const go = (idx: number) => open(() => router.push({ pathname: "/lesson/[id]", params: { id: String(m.lessonId), cau: String(idx + 1) } }));
  return (
    <View style={{ borderTopWidth: line ? 1 : 0, borderTopColor: C.border, backgroundColor: C.card }}>
      <Pressable
        onPress={() => go(m.idx)}
        accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: pressed ? C.card2 : C.card })}
      >
        <View style={{ flex: 1, gap: 5 }}>
          <View style={{ flexDirection: "row" }}>
            <Sentence de={m.de} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <LevelBadge level={m.level} />
            <Text style={{ flex: 1, color: C.muted, fontSize: 13 }} numberOfLines={1}>
              {m.title}
            </Text>
          </View>
        </View>
        <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
      </Pressable>
      {m.more.length > 0 && (
        <Pressable
          onPress={() => setAll(!all)}
          accessibilityRole="button"
          accessibilityState={{ expanded: all }}
          hitSlop={{ top: 4, bottom: 4 }}
          style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, paddingBottom: 12 }}
        >
          <Text style={{ color: C.link, fontSize: 13, fontWeight: "700" }}>{all ? t("word.lessonLess") : t("word.lessonMore", { n: m.count - 1 })}</Text>
          <SymbolView name={all ? "chevron.up" : "chevron.down"} size={10} tintColor={C.link} weight="bold" />
        </Pressable>
      )}
      {all && (
        <View style={{ paddingBottom: 6 }}>
          {m.more.map((s) => (
            <Pressable
              key={s.idx}
              onPress={() => go(s.idx)}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: pressed ? C.card2 : C.card })}
            >
              <Text style={{ width: 30, color: C.muted, fontSize: 12, lineHeight: 21, textAlign: "right", fontVariant: ["tabular-nums"] }}>{s.idx + 1}</Text>
              <Sentence de={s.de} size={14} />
            </Pressable>
          ))}
          {m.count - 1 > m.more.length && (
            <Text style={{ color: C.muted, fontSize: 13, paddingHorizontal: 14, paddingVertical: 6 }}>{t("word.lessonRest", { n: m.count - 1 - m.more.length })}</Text>
          )}
        </View>
      )}
    </View>
  );
}

/**
 * Mọi bài có từ vừa tra trong lời thoại; hiện `first` bài đầu, chạm "Xem thêm" để mở dần tới hết.
 * `open` bọc lệnh mở bài (vd. đóng bảng tra từ trước).
 */
export function LessonMatchList({ matches, first = 5, open = (go) => go() }: { matches: LessonMatches; first?: number; open?: Open }) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(first);
  const [extra, setExtra] = useState<LessonMatch[]>([]); // các trang sau (server trả 20 bài mỗi lần)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = [...matches.items, ...extra];
  const left = matches.lessons - Math.min(limit, items.length);

  const more = async () => {
    const next = limit + 20;
    if (items.length < Math.min(next, matches.lessons)) {
      setBusy(true);
      setError("");
      try {
        const r = await api<LessonMatches>(`/lessons/search?${matches.params}&offset=${items.length}`);
        setExtra((x) => [...x, ...r.items]);
      } catch (e) {
        setError((e as Error).message);
        return;
      } finally {
        setBusy(false);
      }
    }
    setLimit(next);
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
        {items.slice(0, limit).map((m, i) => (
          <Row key={m.lessonId} m={m} line={i > 0} open={open} />
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      {left > 0 &&
        (busy ? (
          <ActivityIndicator color={C.accentText} />
        ) : (
          <Pressable onPress={more} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "center", paddingVertical: 6 }}>
            <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("word.lessonsMore", { n: left })}</Text>
          </Pressable>
        ))}
    </View>
  );
}
