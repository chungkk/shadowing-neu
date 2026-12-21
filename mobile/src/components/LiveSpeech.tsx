import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, View } from "react-native";
import { useI18n } from "@/lib/i18n";
import { liveMatch } from "@/lib/speech-check";
import { C, alpha } from "@/lib/theme";
import { Text } from "./Text";

/** Một từ vừa nghe được: trồi lên + hiện dần; lúc vừa khớp câu gốc thì nảy nhẹ và chuyển xanh */
export function LiveWord({ word, ok, size }: { word: string; ok: boolean; size: number }) {
  const [show] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));
  const wasOk = useRef(ok);
  useEffect(() => {
    Animated.spring(show, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 7 }).start();
  }, [show]);
  useEffect(() => {
    if (ok && !wasOk.current)
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.18, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 10 }),
      ]).start();
    wasOk.current = ok;
  }, [ok, pop]);
  return (
    <Animated.View
      style={{
        opacity: show,
        transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }, { scale: pop }],
      }}
    >
      <Text style={{ color: ok ? C.okText : C.text, fontSize: size, lineHeight: size * 1.45, fontWeight: ok ? "700" : "500" }}>{word}</Text>
    </Animated.View>
  );
}

/** Chấm micro đập theo âm lượng giọng nói (level 0–1) */
export function MicPulse({ level }: { level: Animated.Value }) {
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [ring]);
  return (
    <View style={{ width: 18, height: 18, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: alpha(C.redText, 0.35),
          opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }) }],
        }}
      />
      <Animated.View
        style={{
          width: 9,
          height: 9,
          borderRadius: 4.5,
          backgroundColor: C.redText,
          transform: [{ scale: level.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9], extrapolate: "clamp" }) }],
        }}
      />
    </View>
  );
}

/** Ba chấm nhấp nháy cuối dòng khi máy còn đang nghe (giống ô "nói" của Google Dịch) */
export function Dots() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 3, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: "row", gap: 3, alignItems: "center", height: 20, paddingHorizontal: 2 }}>
      {[0, 1, 2].map((k) => (
        <Animated.View
          key={k}
          style={{
            width: 5,
            height: 5,
            borderRadius: 2.5,
            backgroundColor: C.muted,
            opacity: v.interpolate({ inputRange: [k, k + 0.5, k + 1, 3], outputRange: [0.25, 1, 0.25, 0.25], extrapolate: "clamp" }),
          }}
        />
      ))}
    </View>
  );
}

/**
 * Shadowing, lúc đang ghi âm: chữ máy nghe được hiện ngay theo từng từ (nhận dạng trên máy),
 * từ khớp câu gốc tô xanh. listening = còn đang ghi; tắt thì giữ nguyên chữ (đang chấm / bản cuối).
 */
export default function LiveSpeech({
  target,
  heard,
  level,
  listening,
  checking,
  fs,
}: {
  target: string;
  heard: string;
  level: Animated.Value;
  listening: boolean;
  checking: boolean;
  fs: (n: number) => number;
}) {
  const { t } = useI18n();
  const { words, matched, total } = useMemo(() => liveMatch(target, heard), [target, heard]);
  const size = fs(17);
  const pct = total ? matched / total : 0;
  const [bar] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(bar, { toValue: pct, useNativeDriver: false, speed: 12, bounciness: 4 }).start();
  }, [bar, pct]);

  return (
    <View style={{ gap: 8, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {listening ? <MicPulse level={level} /> : checking ? <ActivityIndicator size="small" color={C.muted} /> : null}
        <Text style={{ color: C.muted, fontSize: fs(13), flex: 1 }}>
          {listening ? (words.length ? t("player.liveMatched", { n: matched, total }) : t("player.liveListening")) : checking ? t("player.speechChecking") : t("player.liveMatched", { n: matched, total })}
        </Text>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: C.line, overflow: "hidden" }}>
        <Animated.View
          style={{
            height: 4,
            borderRadius: 2,
            backgroundColor: C.okText,
            width: bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"], extrapolate: "clamp" }),
          }}
        />
      </View>
      {(words.length > 0 || listening) && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: size * 0.3, minHeight: size * 1.45 }} accessibilityLiveRegion="polite">
          {words.map((w, k) => (
            <LiveWord key={k} word={w.word} ok={w.ok} size={size} />
          ))}
          {listening && <Dots />}
        </View>
      )}
    </View>
  );
}
