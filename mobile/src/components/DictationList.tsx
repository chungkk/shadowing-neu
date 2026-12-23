import { memo, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { Text } from "./Text";
import { Label } from "./ui";
import { C, R, alpha } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";

const ROW = 52;

const Row = memo(function Row({ i, no, text, now, done, onPick }: { i: number; no: number; text: string | null; now: boolean; done: boolean; onPick: (i: number) => void }) {
  const { t } = useI18n();
  // Câu chưa chép: không hiện chữ, cũng không hiện "****" (dấu sao lộ số từ và độ dài từ)
  const label = text ?? (now ? t("dict.rowNow") : t("dict.rowTodo"));
  return (
    <Pressable
      onPress={() => onPick(i)}
      accessibilityRole="button"
      accessibilityLabel={`${no}: ${label}`}
      accessibilityState={{ selected: now }}
      style={({ pressed }) => ({
        height: ROW,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 12,
        borderRadius: R.md,
        backgroundColor: now ? alpha(C.accent, 0.12) : pressed ? C.card2 : "transparent",
      })}
    >
      <Text maxFontSizeMultiplier={1.3} style={{ minWidth: 30, color: now ? C.accentText : C.muted, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
        {no}
      </Text>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={{ flex: 1, color: text === null ? C.muted : C.text, fontSize: 16, lineHeight: 22, fontWeight: now ? "700" : "500", fontStyle: text === null ? "italic" : "normal" }}
      >
        {label}
      </Text>
      {done ? (
        <SymbolView name="checkmark.circle.fill" size={18} tintColor={C.okText} />
      ) : (
        text !== null && <SymbolView name="mic" size={17} tintColor={C.muted} />
      )}
    </Pressable>
  );
});

/**
 * Danh sách câu của bài Chính tả — chỉ dùng trên iPad để lấp khoảng trống quanh thẻ câu.
 * Câu đã chép hiện chữ (✓ = xong cả nói, mic = còn phải nói); câu chưa chép chỉ ghi "Chưa chép".
 */
export const DictationList = memo(function DictationList({
  rows,
  texts,
  shown,
  complete,
  idx,
  doneLabel,
  bottomInset = 0,
  onPick,
}: {
  rows: number[];
  texts: string[];
  /** Câu được phép hiện chữ */
  shown: Set<number>;
  complete: Record<number, unknown>;
  idx: number;
  doneLabel: string;
  bottomInset?: number;
  onPick: (i: number) => void;
}) {
  const { t } = useI18n();
  const ref = useRef<FlatList<number>>(null);
  const at = rows.indexOf(idx);
  // Chờ biết chiều cao khung rồi mới cuộn (cuộn sớm thì lệch mất nửa dòng); khung co lại vì bàn phím cũng cuộn lại
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (at < 0 || height <= 0) return;
    const max = Math.max(0, ROW * rows.length + bottomInset + 12 - height);
    const offset = Math.min(max, Math.max(0, ROW * at - Math.max(0, height - ROW) * 0.3));
    ref.current?.scrollToOffset({ offset, animated: true });
  }, [at, height, rows.length, bottomInset]);
  return (
    <View style={{ flex: 1, paddingHorizontal: 12 }}>
      <View style={{ height: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
        <Label>{t("player.transcript")}</Label>
        <Label>{doneLabel}</Label>
      </View>
      <FlatList
        ref={ref}
        style={{ flex: 1 }}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        data={rows}
        extraData={[idx, shown, complete]}
        keyExtractor={(i) => String(i)}
        getItemLayout={(_, k) => ({ length: ROW, offset: ROW * k, index: k })}
        initialNumToRender={16}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottomInset + 12 }}
        renderItem={({ item: i, index }) => (
          <Row i={i} no={index + 1} text={shown.has(i) ? texts[i] : null} now={i === idx} done={shown.has(i) && !!complete[i]} onPick={onPick} />
        )}
      />
    </View>
  );
});
