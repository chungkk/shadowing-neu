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
import { BAND, C, R } from "@/lib/theme";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import type { RunMode } from "@/lib/quiz/run";
import type { QuizModule } from "@/lib/quiz/store";
import { useL } from "@/lib/quiz/strings";

export const openRun = (module: QuizModule, mode: RunMode, scope: string) => router.push({ pathname: "/quiz/run", params: { module, mode, scope } });

/** Khung tab Luyện thi (`tab`: có thanh thương hiệu) và màn chính Lái xe / LiD (dưới thanh tiêu đề có nút quay lại): cột cuộn + quảng cáo */
export function QuizHome({
  children,
  tab,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  tab?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const { tablet } = useLayout();
  const PAD = tablet ? 24 : 16;
  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      {tab && <BrandBar />}
      <ScrollView
        // Màn chính Lái xe / LiD nằm dưới thanh tiêu đề trong suốt của iOS: để hệ thống tự chừa chỗ
        contentInsetAdjustmentBehavior={tab ? undefined : "automatic"}
        style={{ flex: 1 }}
        contentContainerStyle={{
          width: "100%",
          maxWidth: CONTENT_MAX + 2 * PAD,
          alignSelf: "center",
          paddingHorizontal: PAD,
          paddingTop: tablet ? 20 : 12,
          paddingBottom: tab ? 120 : 60,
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
      style={{ height: 6, borderRadius: 3, backgroundColor: C.card2, flexDirection: "row", overflow: "hidden" }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: ok }}
    >
      <View style={{ width: pct(ok), backgroundColor: C.ok }} />
      <View style={{ width: pct(wrong), backgroundColor: C.red }} />
    </View>
  );
}

/** Đầu màn chính Lái xe / LiD: tiêu đề + một câu + nút đổi hạng / đổi bang, rồi thanh tiến độ */
export function HeroCard({
  title,
  subtitle,
  summary,
  option,
}: {
  title: string;
  subtitle?: string;
  summary: { total: number; done: number; ok: number; wrong: number };
  /** Nút chọn dưới tiêu đề: "Hạng B ⌄", "Berlin ⌄" */
  option?: { text: string; label: string; icon?: ReactNode; onPress: () => void };
}) {
  const L = useL();
  return (
    <PageHeader title={title} sub={subtitle}>
      {option && (
        <Pressable
          onPress={() => {
            haptic.tap();
            option.onPress();
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${option.text}, ${option.label}`}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            height: 36,
            paddingHorizontal: 14,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: C.border,
            backgroundColor: pressed ? C.card2 : C.card,
          })}
        >
          {option.icon}
          <Text style={{ color: C.text, fontWeight: "600", fontSize: 14 }}>{option.text}</Text>
          <SymbolView name="chevron.down" size={11} tintColor={C.muted} weight="semibold" />
        </Pressable>
      )}
      {summary.done > 0 && (
        <View style={{ gap: 8 }}>
          <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
            <Dot color={C.ok} label={L("Đúng", "Richtig")} n={summary.ok} />
            <Dot color={C.red} label={L("Sai", "Falsch")} n={summary.wrong} />
            <Text style={{ marginLeft: "auto", color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>
              {summary.done} / {fmt(summary.total)}
            </Text>
          </View>
        </View>
      )}
    </PageHeader>
  );
}

export const fmt = (n: number) => n.toLocaleString("de-DE");

function Dot({ color, label, n }: { color: string; label: string; n: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ color: C.muted, fontSize: 13 }}>
        {label} <Text style={{ color: C.text, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{n}</Text>
      </Text>
    </View>
  );
}

/** Thẻ hành động chính (Học · Thi thử) khớp BigCard của web: thẻ trắng phẳng; `primary` = khối xanh đậm, chữ trắng */
export function BigTile({ icon, primary, title, subtitle, onPress }: { icon: SFSymbol; primary?: boolean; title: string; subtitle?: string; onPress: () => void }) {
  const { tablet } = useLayout();
  // Chữ to (Dynamic Type cỡ trợ năng) → cho tiêu đề nhiều dòng hơn
  const big = useWindowDimensions().fontScale >= 1.3;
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
        minHeight: tablet ? 180 : 156,
        borderRadius: R.lg,
        borderWidth: 1,
        borderColor: primary ? "transparent" : C.line,
        backgroundColor: primary ? (pressed ? BAND.deep : BAND.bg) : pressed ? C.card2 : C.card,
        padding: 16,
        justifyContent: "space-between",
        gap: 14,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <IconBubble name={icon} size={40} {...(primary ? { color: "#ffffff", bg: "rgba(255,255,255,0.12)" } : null)} />
      <View style={{ gap: 4 }}>
        <Text style={{ color: primary ? "#ffffff" : C.text, fontSize: tablet ? 19 : 17, fontWeight: "700", lineHeight: tablet ? 24 : 22 }} numberOfLines={big ? 4 : 2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={{ color: primary ? "rgba(255,255,255,0.78)" : C.muted, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Dòng trong danh sách nhóm câu: tên · thanh tiến độ · 2 nút Đọc / Luyện.
 * `onToggle`: chạm tên để xổ / thu các dòng con; không có thì chạm tên = Luyện.
 */
export function SetRow({
  title,
  subtitle,
  leading,
  summary,
  first,
  open,
  onToggle,
  onLesen,
  onUeben,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  summary: { total: number; done: number; ok: number; wrong: number };
  first?: boolean;
  open?: boolean;
  onToggle?: () => void;
  onLesen: () => void;
  onUeben: () => void;
}) {
  const L = useL();
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: C.line, padding: 16, gap: 10 }}>
      <Pressable
        onPress={onToggle ?? onUeben}
        accessibilityRole="button"
        accessibilityState={onToggle ? { expanded: !!open } : undefined}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.7 : 1 })}
      >
        {leading}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: "700" }}>{title}</Text>
          {!!subtitle && <Text style={{ color: C.muted, fontSize: 13 }}>{subtitle}</Text>}
        </View>
        {onToggle && <SymbolView name={open ? "chevron.down" : "chevron.right"} size={13} tintColor={C.muted} weight="semibold" />}
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <ProgressBar ok={summary.ok} wrong={summary.wrong} total={summary.total} />
        </View>
        <Text style={{ color: C.muted, fontSize: 13, fontVariant: ["tabular-nums"] }}>
          {summary.done}/{summary.total}
        </Text>
        <SmallBtn title={L("Đọc", "Lesen")} onPress={onLesen} />
        <SmallBtn title={L("Luyện", "Üben")} onPress={onUeben} primary />
      </View>
    </View>
  );
}

function SmallBtn({ title, onPress, primary }: { title: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 5, bottom: 5 }}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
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
