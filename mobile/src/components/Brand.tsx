import { Image } from "expo-image";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { PointsBadge, StreakBadge } from "./Points";
import { NotificationBell } from "./NotificationBell";
import { DISPLAY, Text } from "./Text";

/** Chữ "HalloVN" như logo web */
function Wordmark() {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}
      style={{ fontFamily: DISPLAY, fontWeight: "800", fontSize: 20, letterSpacing: -0.5, color: C.text }}
      accessibilityRole="header"
    >
      Hallo<Text style={{ fontFamily: DISPLAY, fontWeight: "800", color: C.accentText }}>VN</Text>
    </Text>
  );
}

/** Thanh trên cùng các tab: cùng màu nền trang, không viền (như .site-header của web) — linh vật + HalloVN · chuỗi ngày · Exp · chuông */
export function BrandBar() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: C.bar, paddingTop: top }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, height: 54, paddingHorizontal: 16 }}>
        <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 32, height: 32, marginRight: -6 }} />
        <View style={{ flex: 1 }}>
          <Wordmark />
        </View>
        <StreakBadge />
        <PointsBadge />
        <NotificationBell />
      </View>
    </View>
  );
}
