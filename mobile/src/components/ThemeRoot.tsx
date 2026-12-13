import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { createContext, Fragment, use, useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { PALETTE, getScheme, setThemePref, useScheme, type Scheme, type ThemePref } from "@/lib/theme";
import { useReduceMotion } from "./Points";

const SwitchCtx = createContext<(next: ThemePref) => void>(setThemePref);
/** Đổi giao diện kèm màn chuyển có linh vật */
export const useSwitchTheme = () => use(SwitchCtx);

/** Như bật tắt đèn: màn phủ màu nền mới hiện lên, linh vật nảy ra cùng mặt trời / mặt trăng rồi mờ đi */
function Veil({ next, onCovered, onDone }: { next: Scheme; onCovered: () => void; onDone: () => void }) {
  const [fade] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let alive = true;
    const popAnim = Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true });
    let fadeOutAnim: Animated.CompositeAnimation | null = null;
    const fadeInAnim = Animated.timing(fade, { toValue: 1, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true });
    popAnim.start();
    fadeInAnim.start(({ finished }) => {
      if (!finished || !alive) return;
      onCovered();
      fadeOutAnim = Animated.timing(fade, { toValue: 0, duration: 280, delay: 320, easing: Easing.in(Easing.quad), useNativeDriver: true });
      fadeOutAnim.start(({ finished: outDone }) => {
        if (outDone && alive) onDone();
      });
    });
    return () => {
      alive = false;
      popAnim.stop();
      fadeInAnim.stop();
      fadeOutAnim?.stop();
    };
    // Chỉ chạy một lần cho mỗi lần đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const p = PALETTE[next];
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { zIndex: 9999, elevation: 9999, backgroundColor: p.background, opacity: fade, alignItems: "center", justifyContent: "center" },
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 132, height: 132 }} />
        <Animated.View
          style={{
            position: "absolute",
            right: -8,
            top: -4,
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: p.gold,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) }],
          }}
        >
          <SymbolView name={next === "dark" ? "moon.stars.fill" : "sun.max.fill"} size={24} tintColor="#16203a" />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Dựng lại cây màn hình khi đổi giao diện: màu đọc từ `C` ngay trong lúc render, còn React Compiler nhớ kết quả theo component,
 * nên chỉ có dựng lại mới lấy được màu mới. Trạng thái điều hướng nằm ngoài cây này nên không mất.
 */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const scheme = useScheme();
  const reduce = useReduceMotion();
  const [veil, setVeil] = useState<{ next: Scheme; id: number } | null>(null);
  const switchTo = (next: ThemePref) => {
    if (veil) return;
    if (next === "system" || next === getScheme() || reduce) {
      setThemePref(next);
      return;
    }
    setVeil({ next, id: Date.now() });
  };
  return (
    <SwitchCtx value={switchTo}>
      {/* Ngoài cây dựng lại: gỡ rồi gắn lại StatusBar lúc đổi giao diện làm chữ giữ màu cũ */}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Fragment key={scheme}>{children}</Fragment>
      {veil && <Veil key={veil.id} next={veil.next} onCovered={() => setThemePref(veil.next)} onDone={() => setVeil(null)} />}
    </SwitchCtx>
  );
}
