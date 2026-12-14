import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { LevelBadge } from "./ui";
import { useI18n } from "@/lib/i18n";
import { C, R } from "@/lib/theme";
import type { LessonMatch, LessonMatches } from "@/lib/useLessonSearch";

/** Mở bài đúng câu chứa từ (câu đếm từ 1, giống ?cau= trên web) */
const openMatch = (m: LessonMatch) => router.push({ pathname: "/lesson/[id]", params: { id: String(m.lessonId), cau: String(m.idx + 1) } });

/** Các bài có từ vừa tra trong lời thoại: câu chứa từ + tên bài; chạm → mở bài đúng câu đó. `open` bọc lệnh mở (vd. đóng bảng tra từ trước) */
export function LessonMatchList({ matches, first = 5, open = (go) => go() }: { matches: LessonMatches; first?: number; open?: (go: () => void) => void }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? matches.items : matches.items.slice(0, first);
  const hidden = matches.items.length - shown.length;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
        {shown.map((m, i) => (
          <Pressable
            key={m.lessonId}
            onPress={() => open(() => openMatch(m))}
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
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={{ color: C.text, fontSize: 15, lineHeight: 22, fontWeight: "600" }}>
                {m.de.split(/\*\*(.+?)\*\*/g).map((part, k) =>
                  k % 2 ? (
                    <Text key={k} style={{ color: C.accentText, fontWeight: "800" }}>
                      {part}
                    </Text>
                  ) : (
                    part
                  ),
                )}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <LevelBadge level={m.level} />
                <Text style={{ flex: 1, color: C.muted, fontSize: 13 }} numberOfLines={1}>
                  {m.title}
                </Text>
                {m.count > 1 && <Text style={{ color: C.muted, fontSize: 13 }}>{t("word.lessonSentences", { n: m.count })}</Text>}
              </View>
            </View>
            <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
          </Pressable>
        ))}
      </View>
      {hidden > 0 && (
        <Pressable onPress={() => setAll(true)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "center", paddingVertical: 6 }}>
          <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("word.lessonsMore", { n: hidden })}</Text>
        </Pressable>
      )}
      {all && matches.lessons > matches.items.length && (
        <Text style={{ color: C.muted, fontSize: 13, textAlign: "center" }}>{t("word.lessonsCapped", { n: matches.items.length, total: matches.lessons })}</Text>
      )}
    </View>
  );
}
