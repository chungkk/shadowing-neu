import { useCallback, useEffect, useState } from "react";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { AccessibilityInfo, Animated, Easing, Pressable, View } from "react-native";
import { FONT, Text } from "./Text";
import { api, type Points } from "@/lib/api";
import { C, alpha, themed } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { setPointsTotal, usePoints } from "@/lib/points";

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

/** Kim cương điểm — cùng hình với bản web (assets/images/gem.svg) */
export function Gem({ size = 20 }: { size?: number }) {
  return <Image source={require("@/assets/images/gem.svg")} style={{ width: size, height: size }} />;
}

const SPARKS = themed(() => Array.from({ length: 8 }, (_, k) => {
  const a = ((k * 45 + 22) * Math.PI) / 180;
  const d = k % 2 ? 16 : 24;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, c: k % 3 === 0 ? C.gem : k % 3 === 1 ? C.accent : C.text };
}));
const POP_MS = 1100;

/**
 * Huy hiệu tổng điểm. `earned` tăng (vừa được điểm) → kim cương nảy, tia lấp lánh, "+`gain`" bật lên ngay cạnh kim cương rồi mờ dần.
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
        paddingLeft: 4,
        paddingRight: 9,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: onBand ? "rgba(255,255,255,0.22)" : alpha(C.gem, 0.3),
        backgroundColor: onBand ? "rgba(255,255,255,0.12)" : C.gemSoft,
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
          <Gem size={20} />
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
  const { t } = useI18n();
  const id = user?.id;
  const total = usePoints(id);
  useFocusEffect(
    useCallback(() => {
      if (id === undefined) return;
      let alive = true;
      api<Points>(`/points?tz=${new Date().getTimezoneOffset()}`).then(
        (r) => {
          if (alive) setPointsTotal(id, r.total);
        },
        () => {},
      );
      return () => {
        alive = false;
      };
    }, [id]),
  );
  if (total === null) return null;
  return (
    <Pressable onPress={() => router.push("/leaderboard")} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("board.title")}>
      <PointsPill total={total} earned={0} onBand={onBand} />
    </Pressable>
  );
}
