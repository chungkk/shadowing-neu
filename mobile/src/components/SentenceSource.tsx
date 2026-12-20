import { SymbolView } from "expo-symbols";
import { View } from "react-native";
import { Text } from "./Text";
import { LevelBadge } from "./ui";
import { useI18n } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { SentenceSource } from "@/lib/useSentenceSearch";

/** Dòng nguồn của câu: "A2 · Bài học · tên bài" hoặc "▶ Kênh · tên video" / "🎧 Podcast · tên tập" */
export function SourceLine({ source }: { source: SentenceSource }) {
  const { t } = useI18n();
  if (source.type === "lesson") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <LevelBadge level={source.level} />
        <Text style={{ color: C.okText, fontSize: 13, fontWeight: "700" }}>{t("sent.lesson")}</Text>
        <Text style={{ flex: 1, color: C.muted, fontSize: 13 }} numberOfLines={1}>
          {source.title}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <SymbolView name={source.type === "podcast" ? "headphones" : "play.rectangle"} size={13} tintColor={C.muted} />
      <Text style={{ flexShrink: 1, maxWidth: "45%", color: C.text, fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
        {source.channel}
      </Text>
      <Text style={{ flex: 1, color: C.muted, fontSize: 13 }} numberOfLines={1}>
        · {source.title}
      </Text>
    </View>
  );
}
