import { useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BannerAd, BannerAdSize, useForeground } from "react-native-google-mobile-ads";
import { ADS_ENABLED, BANNER_UNIT_ID, useAdsReady } from "@/lib/ads";
import { C } from "@/lib/theme";

/**
 * Banner 320×50 neo ở cuối tab Luyện thi (ngay trên thanh tab) và màn chính Lái xe, LiD (mép dưới màn hình).
 * Chưa có quảng cáo / không được phép xin quảng cáo thì không chiếm chỗ.
 */
export function AdBanner() {
  const ready = useAdsReady();
  const ref = useRef<BannerAd>(null);
  const [loaded, setLoaded] = useState(false);
  const insets = useSafeAreaInsets();

  // iOS: WKWebView của banner có thể trắng sau khi app vào nền — tải lại khi quay về
  useForeground(() => {
    ref.current?.load();
  });

  if (!ADS_ENABLED || !ready) return null;
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: C.background,
        borderTopWidth: loaded ? 1 : 0,
        borderTopColor: C.border,
        // Màn tab trải xuống dưới thanh tab nổi: chừa đúng phần thanh tab (safe area dưới đã gồm thanh tab)
        paddingBottom: loaded ? insets.bottom : 0,
      }}
    >
      <BannerAd
        ref={ref}
        unitId={BANNER_UNIT_ID}
        size={BannerAdSize.BANNER}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={() => setLoaded(false)}
      />
    </View>
  );
}
