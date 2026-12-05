import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BAND, C, type BandZone } from "@/lib/theme";
import { PointsBadge } from "./Points";
import { NotificationBell } from "./NotificationBell";
import { DISPLAY, Text } from "./Text";
import { ThemeToggle } from "./ThemeRoot";

/** Chữ "HalloVN" như logo web: trên dải xanh (.on-band) là chữ trắng + "VN" màu vạch nhấn khu vực */
export function Wordmark({ size = 20, onBand = false, accentColor }: { size?: number; onBand?: boolean; accentColor?: string }) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}
      style={{ fontFamily: DISPLAY, fontWeight: "800", fontSize: size, letterSpacing: -0.5, color: onBand ? "#ffffff" : C.text }}
      accessibilityRole="header"
    >
      Hallo<Text style={{ fontFamily: DISPLAY, fontWeight: "800", color: onBand ? (accentColor ?? "#86efac") : C.accentText }}>VN</Text>
    </Text>
  );
}

/** Thanh trên cùng các tab (.site-header.on-band): dải màu khu vực + linh vật + HalloVN · Exp · chuông · sáng/tối */
export function BrandBar({ zone = "default" }: { zone?: BandZone }) {
  const { top } = useSafeAreaInsets();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const b = BAND[zone];
  return (
    <View style={{ backgroundColor: b.bg, paddingTop: top, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.14)" }}>
      {focused && <StatusBar style="light" />}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 54, paddingHorizontal: 14 }}>
        <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 32, height: 32 }} />
        <View style={{ flex: 1 }}>
          <Wordmark onBand accentColor={b.accent} />
        </View>
        <PointsBadge onBand />
        <NotificationBell onBand accentColor={b.accent} />
        <ThemeToggle onBand />
      </View>
    </View>
  );
}
