import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { haptic } from "@/lib/haptics";
import { C, R, STICKER } from "@/lib/theme";

/** Nhóm dòng: tiêu đề nhỏ · khung bo góc chứa các dòng · chú thích bên dưới */
export function Section({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {!!title && (
        <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600", marginLeft: 4 }} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: R.lg, overflow: "hidden" }}>{children}</View>
      {!!footer && <Text style={{ color: C.muted, fontSize: 13, marginHorizontal: 4, lineHeight: 18 }}>{footer}</Text>}
    </View>
  );
}

/**
 * Một dòng trong nhóm: biểu tượng trơn một màu · tiêu đề (+ dòng phụ) · giá trị / mũi tên.
 * `open` → mở rộng phần nội dung bên dưới · `external` → mũi tên ra ngoài (mở trang web)
 */
export function Row({
  icon,
  title,
  subtitle,
  value,
  valueColor = C.muted,
  color = C.text,
  first,
  open,
  chevron = true,
  external,
  trailing,
  disabled,
  onPress,
  children,
}: {
  icon: SFSymbol;
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: string;
  color?: string;
  first?: boolean;
  open?: boolean;
  chevron?: boolean;
  external?: boolean;
  trailing?: ReactNode;
  disabled?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const inner = (
    <>
      <View style={{ width: 26, alignItems: "center" }}>
        <SymbolView name={icon} size={20} tintColor={color === C.text ? C.accentText : color} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color, fontSize: 16, fontWeight: "600" }} numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {!!value && (
        <Text style={{ color: valueColor, fontSize: 15, maxWidth: "45%" }} numberOfLines={1}>
          {value}
        </Text>
      )}
      {trailing}
      {chevron && (
        <SymbolView
          name={external ? "arrow.up.right" : open ? "chevron.down" : "chevron.right"}
          size={13}
          tintColor={C.muted}
          weight="semibold"
        />
      )}
    </>
  );

  const rowStyle = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 54,
    opacity: disabled ? 0.5 : 1,
  };

  return (
    <View>
      {/* Kẻ phân cách thụt vào sau ô biểu tượng, như danh sách iOS */}
      {!first && <View style={{ height: 1, backgroundColor: C.line, marginLeft: 54 }} />}
      {onPress ? (
        <Pressable
          onPress={() => {
            haptic.select();
            onPress();
          }}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{
            ...(open !== undefined ? { expanded: open } : {}),
            ...(disabled ? { disabled: true } : {}),
          }}
          style={({ pressed }) => [rowStyle, { backgroundColor: pressed ? C.card2 : "transparent" }]}
        >
          {inner}
        </Pressable>
      ) : (
        <View style={rowStyle}>{inner}</View>
      )}
      {open && <View style={{ paddingHorizontal: 14, paddingBottom: 16, gap: 10 }}>{children}</View>}
    </View>
  );
}
