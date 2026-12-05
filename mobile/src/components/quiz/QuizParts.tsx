import type { ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { SafeAreaView } from "react-native-safe-area-context";
import { AdBanner } from "@/components/AdBanner";
import { BrandBar } from "@/components/Brand";
import { Text } from "@/components/Text";
import { IconBubble, PageHeader, styles } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { BAND, C, STICKER, type BandZone, type Sec } from "@/lib/theme";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import type { RunMode } from "@/lib/quiz/run";
import type { QuizModule } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";

export const openRun = (module: QuizModule, mode: RunMode, scope: string) => router.push({ pathname: "/quiz/run", params: { module, mode, scope } });

/** Khung tab Lái xe / LiD: thanh thương hiệu + cột cuộn */
export function QuizTabScreen({
  zone = "default",
  children,
  refreshing,
  onRefresh,
}: {
  zone?: BandZone;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar zone={zone} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          width: "100%",
          maxWidth: CONTENT_MAX + 2 * PAD,
          alignSelf: "center",
          paddingHorizontal: PAD,
          paddingTop: tablet ? 20 : 12,
          paddingBottom: 120,
          gap: 16,
        }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.accentText} /> : undefined}
      >
        {children}
      </ScrollView>
      <AdBanner />
    </SafeAreaView>
  );
}

/** Màn phụ (stack) có cột cuộn giữa màn */
export function QuizPage({ children }: { children: ReactNode }) {
  const { tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  return (
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ width: "100%", maxWidth: CONTENT_MAX + 2 * PAD, alignSelf: "center", padding: PAD, paddingBottom: 60, gap: 16 }}>
      {children}
    </ScrollView>
  );
}

export function ProgressBar({ ok, wrong, total }: { ok: number; wrong: number; total: number }) {
  const pct = (n: number) => `${total ? (n / total) * 100 : 0}%` as const;
  return (
    <View
      style={{ height: 8, borderRadius: 4, backgroundColor: C.card2, flexDirection: "row", overflow: "hidden" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: ok }}
    >
      <View style={{ width: pct(ok), backgroundColor: C.ok }} />
      <View style={{ width: pct(wrong), backgroundColor: C.red }} />
    </View>
  );
}

/** Đầu tab Lái xe / LiD: PageHeader phẳng kiểu Linear/Notion + thanh tiến độ gọn + nút cài đặt */
export function HeroCard({
  sec,
  icon,
  title,
  subtitle,
  summary,
  onSettings,
  settingsLabel,
  settingsIcon,
  settingsText,
}: {
  sec: Sec;
  icon: SFSymbol;
  title: string;
  subtitle: string;
  summary: { total: number; done: number; ok: number; wrong: number };
  onSettings?: () => void;
  settingsLabel?: string;
  /** Thay biểu tượng & chữ mặc định ("Tuỳ chọn") của nút góc phải, ví dụ huy hiệu bang + "Đổi bang" */
  settingsIcon?: ReactNode;
  settingsText?: string;
}) {
  const L = useL();
  const pct = summary.total ? Math.round((summary.ok / summary.total) * 100) : 0;
  return (
    <PageHeader
      sec={sec}
      icon={icon}
      title={title}
      sub={subtitle}
      meta={
        onSettings && (
          <Pressable
            onPress={() => {
              haptic.tap();
              onSettings();
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={settingsLabel}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              height: 32,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: C.border,
              backgroundColor: pressed ? C.card2 : C.card,
            })}
          >
            {settingsIcon ?? <SymbolView name="slider.horizontal.3" size={14} tintColor={C.text} weight="semibold" />}
            <Text style={{ color: C.text, fontWeight: "600", fontSize: 13 }}>{settingsText ?? L("Tuỳ chọn", "Optionen")}</Text>
          </Pressable>
        )
      }
    >
      <View style={{ gap: 8 }}>
        <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.ok }} />
            <Text style={{ color: C.muted, fontSize: 12 }}>
              {L("Đúng", "Richtig")} <Text style={{ color: C.text, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{summary.ok}</Text>
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.red }} />
            <Text style={{ color: C.muted, fontSize: 12 }}>
              {L("Sai", "Falsch")} <Text style={{ color: C.text, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{summary.wrong}</Text>
            </Text>
          </View>
          <Text style={{ marginLeft: "auto", color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
            <Text style={{ color: C.text, fontWeight: "700" }}>{summary.done}</Text>/{summary.total} ({pct}%)
          </Text>
        </View>
      </View>
    </PageHeader>
  );
}

/**
 * Thẻ hành động chính (Học · Thi thử) khớp BigCard của web:
 * tone: "sec" = thẻ phẳng trắng/obsidian viền mảnh · "ink" = thẻ chính nền xanh rừng đậm (#0f3f27 / #0b2e1b) chữ trắng
 */
export function BigTile({ icon, sec, tone = "sec", title, subtitle, onPress }: { icon: SFSymbol; sec: Sec; tone?: "sec" | "ink"; title: string; subtitle?: string; onPress: () => void }) {
  const { tablet } = useLayout();
  const big = useBigType();
  const primary = tone === "ink";
  const band = BAND[sec === "lid" ? "lid" : "laixe"];
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(", ")}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: tablet ? 180 : 152,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: primary ? "rgba(255,255,255,0.15)" : C.line,
        backgroundColor: primary ? (pressed ? band.deep : band.bg) : pressed ? C.card2 : C.card,
        padding: 16,
        justifyContent: "space-between",
        gap: 14,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: primary ? "rgba(255,255,255,0.15)" : C.line,
          backgroundColor: primary ? "rgba(255,255,255,0.12)" : C.card2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SymbolView name={icon} size={20} tintColor={primary ? "#ffffff" : C.text} weight="semibold" />
      </View>
      <View style={{ gap: 4 }}>
        <Text
          style={{ color: primary ? "#ffffff" : C.text, fontSize: tablet ? 19 : 16, fontWeight: "700", lineHeight: tablet ? 24 : 21 }}
          numberOfLines={big ? 4 : 2}
        >
          {title}
        </Text>
        {!!subtitle && (
          <Text style={{ color: primary ? "rgba(255,255,255,0.8)" : C.muted, fontSize: 12, lineHeight: 17 }} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** Chữ to (Dynamic Type cỡ trợ năng) → bố cục thưa hơn: hàng 4 nút thành lưới 2 cột, thẻ lớn cho nhiều dòng */
const useBigType = () => useWindowDimensions().fontScale >= 1.3;

export function IconRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: useBigType() ? "wrap" : "nowrap", gap: 10 }}>{children}</View>;
}

/** Nút icon nhỏ trong hàng 4 nút: ô màu + nhãn ngắn + số đếm */
export function IconButton({ icon, tone, label, count, onPress }: { icon: SFSymbol; tone: Tone; label: string; count?: number; onPress: () => void }) {
  const { tablet } = useLayout();
  const big = useBigType();
  const box = tablet ? 52 : 42;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count != null ? `${label}, ${count}` : label}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexBasis: big ? "45%" : 0,
        paddingVertical: 12,
        paddingHorizontal: 4,
        gap: 6,
        borderRadius: 14,
        ...STICKER,
        backgroundColor: pressed ? C.card2 : C.card,
        alignItems: "center",
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ width: box, height: box, borderRadius: 12, backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }}>
        <SymbolView name={icon} size={box * 0.48} tintColor={tone.fg} weight="semibold" />
      </View>
      <Text style={{ color: C.text, fontSize: 12, fontWeight: "700", textAlign: "center" }} numberOfLines={2}>
        {label}
      </Text>
      {count != null && <Text style={{ color: C.muted, fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{count}</Text>}
    </Pressable>
  );
}

/** Dòng menu phụ: icon · tiêu đề · mô tả · mũi tên */
export function MenuRow({ icon, tone, title, subtitle, onPress }: { icon: SFSymbol; tone: Tone; title: string; subtitle?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(", ")}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, minHeight: 64, borderRadius: 16, ...STICKER, backgroundColor: pressed ? C.card2 : C.card, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <IconBubble name={icon} color={tone.fg} bg={tone.bg} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      <SymbolView name="chevron.right" size={14} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/** Dòng trong danh sách nhóm câu: tên · số câu · thanh tiến độ · 2 nút Đọc / Luyện */
export function SetRow({
  title,
  subtitle,
  summary,
  first,
  onLesen,
  onUeben,
}: {
  title: string;
  subtitle?: string;
  summary: { total: number; done: number; ok: number; wrong: number };
  first?: boolean;
  onLesen: () => void;
  onUeben: () => void;
}) {
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: C.line, padding: 14, gap: 8 }}>
      <Pressable onPress={onUeben} accessibilityRole="button" style={{ gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
        {!!subtitle && <Text style={{ color: C.muted, fontSize: 13 }}>{subtitle}</Text>}
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
          <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
            {summary.done}/{summary.total} · ✓ {summary.ok} · ✗ {summary.wrong}
          </Text>
        </View>
        <SmallBtn title="Lesen" onPress={onLesen} />
        <SmallBtn title="Üben" onPress={onUeben} primary />
      </View>
    </View>
  );
}

export function SmallBtn({ title, onPress, primary }: { title: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: primary ? C.accentSoft : C.border,
        backgroundColor: primary ? C.accentSoft : C.card,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Text style={{ color: primary ? C.accentText : C.text, fontWeight: "700", fontSize: 14 }}>{title}</Text>
    </Pressable>
  );
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {!!title && <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", marginLeft: 14 }}>{title}</Text>}
      <View style={{ backgroundColor: C.card, ...STICKER, borderRadius: 16, overflow: "hidden" }}>{children}</View>
    </View>
  );
}

/** Màu nút icon theo nghĩa (ô nhạt + biểu tượng đậm, như .icon-bubble .tint-* của web) */
export type Tone = { bg: string; fg: string };
export const TONES = () => ({
  doc: { bg: C.accentSoft, fg: C.accentText }, // đề mẫu, nội dung
  wrong: { bg: C.redSoft, fg: C.redText }, // câu sai
  marked: { bg: C.goldSoft, fg: C.amber }, // đánh dấu = bút dạ quang
  stats: { bg: C.gemSoft, fg: C.gem }, // thống kê
  state: { bg: C.coralSoft, fg: C.coralText }, // câu của bang
  all: { bg: C.card2, fg: C.text }, // luyện tất cả
});
