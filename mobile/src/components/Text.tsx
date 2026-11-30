import type { ComponentProps, ComponentRef } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type StyleProp, type TextStyle } from "react-native";

/**
 * Chữ như web (Monochrome Editorial + Emerald Green, DESIGN.md): Manrope cho cả UI lẫn tiêu đề,
 * hỗ trợ đầy đủ dấu tiếng Việt và ký tự Đức (ä, ö, ü, ß).
 * Vẫn theo Dynamic Type (allowFontScaling mặc định) — chặn ở 1.6× để thẻ, nút không tràn khung.
 */
export const FONT = "Manrope";
export const DISPLAY = "Manrope";

/** Chữ lớn nhất theo cài đặt Cỡ chữ của iOS */
export const MAX_SCALE = 1.6;

const base = StyleSheet.create({ font: { fontFamily: FONT } });

/** Manrope có độ đậm tối đa 800ExtraBold → chuyển 900 về 800 để khớp đúng nét đã nhúng */
const CLAMP: Record<string, TextStyle["fontWeight"]> = { "900": "800" };
function clampWeight(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style);
  if (!flat?.fontWeight) return style;
  const w = CLAMP[String(flat.fontWeight)];
  return w ? [style, { fontWeight: w }] : style;
}

export function Text({ style, maxFontSizeMultiplier = MAX_SCALE, ...props }: ComponentProps<typeof RNText>) {
  return <RNText maxFontSizeMultiplier={maxFontSizeMultiplier} {...props} style={[base.font, clampWeight(style)]} />;
}

export type TextInput = ComponentRef<typeof RNTextInput>;
// eslint-disable-next-line @typescript-eslint/no-redeclare -- kiểu + component cùng tên, như TextInput của react-native
export function TextInput({ style, maxFontSizeMultiplier = MAX_SCALE, ...props }: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput maxFontSizeMultiplier={maxFontSizeMultiplier} {...props} style={[base.font, clampWeight(style as StyleProp<TextStyle>)]} />;
}
