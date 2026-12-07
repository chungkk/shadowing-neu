import { useCallback, useEffect, useState } from "react";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { AccessibilityInfo, Animated, Easing, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONT, Text } from "./Text";
import { api, type Points } from "@/lib/api";
import { C, alpha, themed } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { dismissStreakToast, setPointsTotal, syncDayStreak, useDayStreak, usePoints, useStreakToast } from "@/lib/points";

/** Điểm chính tả (bản di động của PointsBadge trên web): gõ đúng 1 từ → +1 ngay, mỗi từ của câu chỉ tính 1 lần; mỗi từ bấm xem → −2 */

/** Hệ thống đang bật "Giảm chuyển động" */
export function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOn);
    return () => sub.remove();
  }, []);
  return on;
}

/** Biểu tượng Exp — cùng hình với bản web (assets/images/exp.svg) */
export function ExpIcon({ size = 20 }: { size?: number }) {
  return <Image source={require("@/assets/images/exp.svg")} style={{ width: size, height: size }} />;
}

const SPARKS = themed(() => Array.from({ length: 8 }, (_, k) => {
  const a = ((k * 45 + 22) * Math.PI) / 180;
  const d = k % 2 ? 16 : 24;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, c: k % 3 === 0 ? C.gem : k % 3 === 1 ? C.accent : C.text };
}));
const POP_MS = 1100;

/**
 * Huy hiệu tổng điểm. `earned` tăng (vừa được điểm) → Exp nảy, tia lấp lánh, "+`gain`" bật lên ngay cạnh Exp rồi mờ dần.
 * Giảm chuyển động → chỉ "+`gain`" hiện rồi mờ.
 */
export function PointsPill({ total, earned, gain = 0, onBand = false }: { total: number; earned: number; gain?: number; onBand?: boolean }) {
  const { lang } = useI18n();
  const reduce = useReduceMotion();
  const [bump] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!earned) return;
    bump.setValue(0);
    pop.setValue(0);
    Animated.parallel([
      Animated.timing(bump, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(3)), useNativeDriver: true }),
      Animated.timing(pop, { toValue: 1, duration: POP_MS, easing: Easing.linear, useNativeDriver: true }),
    ]).start();
  }, [earned, bump, pop]);

  const spark = (input: number[], output: number[]) => pop.interpolate({ inputRange: input, outputRange: output, extrapolate: "clamp", easing: Easing.out(Easing.cubic) });
  const scale = reduce ? 1 : bump.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.4, 1] });
  const rotate = reduce ? "0deg" : bump.interpolate({ inputRange: [0, 0.35, 1], outputRange: ["0deg", "-12deg", "0deg"] });
  return (
    <View
      accessible
      accessibilityLabel={`${total}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingLeft: onBand ? 8 : 4,
        paddingRight: onBand ? 11 : 9,
        paddingVertical: onBand ? 0 : 4,
        height: onBand ? 38 : undefined,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: onBand ? "rgba(255,255,255,0.2)" : alpha(C.gem, 0.3),
        backgroundColor: onBand ? "rgba(255,255,255,0.1)" : C.gemSoft,
      }}
    >
      <Animated.Text
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          position: "absolute",
          right: "100%",
          marginRight: 6,
          color: onBand ? "#86efac" : C.gem,
          fontFamily: FONT,
          fontSize: 16,
          fontWeight: "800",
          textShadowColor: alpha(C.gem, 0.6),
          textShadowRadius: 10,
          textShadowOffset: { width: 0, height: 0 },
          opacity: pop.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: reduce
            ? []
            : [
                { translateX: pop.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [10, 0, 0, -6] }) },
                { scale: pop.interpolate({ inputRange: [0, 0.2, 0.35, 0.7, 1], outputRange: [0.4, 1.25, 1, 1, 0.9] }) },
              ],
        }}
      >
        +{gain}
      </Animated.Text>
      <View>
        <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
          <ExpIcon size={20} />
        </Animated.View>
        {!reduce && (
          <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}>
            {SPARKS.map((s, k) => (
              <Animated.View
                key={k}
                style={{
                  position: "absolute",
                  left: -2.5,
                  top: -2.5,
                  width: 5,
                  height: 5,
                  borderRadius: 2.5,
                  backgroundColor: s.c,
                  opacity: spark([0, 0.03, 0.38, 0.55], [0, 1, 1, 0]),
                  transform: [{ translateX: spark([0, 0.55], [0, s.x]) }, { translateY: spark([0, 0.55], [0, s.y]) }, { scale: spark([0, 0.55], [1.2, 0.2]) }],
                }}
              />
            ))}
          </View>
        )}
      </View>
      <Text style={{ color: onBand ? "#86efac" : C.gem, fontWeight: "700", fontSize: 14, fontVariant: ["tabular-nums"] }}>
        {total.toLocaleString(lang === "de" ? "de-DE" : "vi-VN")}
      </Text>
    </View>
  );
}

/** Huy hiệu tổng điểm trên đầu các tab (như thanh trên cùng của web): mở tab → lấy số mới nhất; khách không hiện */
export function PointsBadge({ onBand = false }: { onBand?: boolean }) {
  const { user } = useAuth();
  const id = user?.id;
  const total = usePoints(id);
  useFocusEffect(
    useCallback(() => {
      if (id === undefined) return;
      let alive = true;
      api<Points>(`/points?tz=${new Date().getTimezoneOffset()}`).then(
        (r) => {
          if (!alive) return;
          setPointsTotal(id, r.total);
          if (r.dayStreak !== undefined) syncDayStreak(id, r.dayStreak, !!r.studiedToday);
        },
        () => {},
      );
      return () => {
        alive = false;
      };
    }, [id]),
  );
  if (total === null) return null;
  return <PointsPill total={total} earned={0} onBand={onBand} />;
}

/** Huy hiệu ngọn lửa chuỗi ngày trên BrandBar: mờ khi hôm nay chưa học, sáng cam ấm khi đã giữ chuỗi */
export function StreakBadge({ onBand = false }: { onBand?: boolean }) {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const reduce = useReduceMotion();
  const { streak, studiedToday, bump } = useDayStreak(user?.id);
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!bump || reduce) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(3)), useNativeDriver: true }).start();
  }, [bump, reduce, anim]);

  if (streak === null) return null;
  const scale = reduce ? 1 : anim.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.35, 1] });
  const label = studiedToday ? t("streak.badgeOn", { n: streak }) : t("streak.badgeOff", { n: streak });
  const iconColor = studiedToday ? (onBand ? "#fbbf24" : C.amber) : onBand ? "rgba(255,255,255,0.62)" : C.muted;
  const textColor = studiedToday ? (onBand ? "#fde68a" : C.amber) : onBand ? "rgba(255,255,255,0.7)" : C.muted;

  return (
    <Pressable
      onPress={() => router.push("/stats")}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: onBand ? 9 : 8,
        paddingVertical: onBand ? 0 : 4,
        height: onBand ? 38 : undefined,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: studiedToday
          ? onBand
            ? "rgba(251,191,36,0.45)"
            : alpha(C.gold, 0.38)
          : onBand
            ? "rgba(255,255,255,0.16)"
            : C.line,
        backgroundColor: studiedToday
          ? onBand
            ? "rgba(251,191,36,0.16)"
            : C.goldSoft
          : onBand
            ? "rgba(255,255,255,0.06)"
            : C.card2,
        opacity: pressed ? 0.8 : studiedToday ? 1 : 0.72,
      })}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <SymbolView name={studiedToday ? "flame.fill" : "flame"} size={16} tintColor={iconColor} />
      </Animated.View>
      <Text style={{ color: textColor, fontWeight: "700", fontSize: 14, fontVariant: ["tabular-nums"] }}>
        {streak.toLocaleString(lang === "de" ? "de-DE" : "vi-VN")}
      </Text>
    </Pressable>
  );
}

/** Thanh nổi báo "Đã giữ chuỗi N ngày" đúng 1 lần trong ngày khi vừa chuyển từ chưa học → đã học */
export function StreakToast() {
  const toast = useStreakToast();
  const { t } = useI18n();
  const { bottom } = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!toast) return;
    anim.setValue(reduce ? 1 : 0);
    if (!reduce) {
      Animated.spring(anim, { toValue: 1, friction: 7, tension: 140, useNativeDriver: true }).start();
    }
    const timer = setTimeout(() => dismissStreakToast(toast.id), 3600);
    return () => clearTimeout(timer);
  }, [toast, reduce, anim]);

  if (!toast) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: Math.max(bottom, 12) + 64,
        alignItems: "center",
        zIndex: 999,
      }}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderRadius: 999,
          backgroundColor: C.text,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
          opacity: anim,
          transform: reduce ? [] : [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        }}
      >
        <SymbolView name="flame.fill" size={18} tintColor="#fb923c" />
        <Text style={{ color: C.background, fontSize: 14, fontWeight: "800" }}>{t("streak.kept", { n: toast.streak })}</Text>
      </Animated.View>
    </View>
  );
}
