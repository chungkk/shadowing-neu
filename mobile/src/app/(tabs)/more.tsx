import { router, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { Image } from "expo-image";
import { Pressable, ScrollView, View } from "react-native";
import { DISPLAY, Text } from "@/components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { IconBubble, pressScale, styles } from "@/components/ui";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import type { User } from "@/lib/api";
import { BrandBar } from "@/components/Brand";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { C, R, STICKER } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX, useLayout } from "@/lib/layout";

/** Thẻ đầu trang khi đã đăng nhập: ảnh · tên → Tài khoản */
function ProfileCard({ user }: { user: User }) {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/account" as Href)}
      accessibilityRole="button"
      accessibilityLabel={`${user.name}, ${t("acc.manage")}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: R.lg,
        ...STICKER,
        backgroundColor: pressed ? C.card2 : C.card,
      })}
    >
      <ProfileAvatar user={user} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 }} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={{ color: C.muted, fontSize: 14 }} numberOfLines={1}>
          {t("acc.manage")}
        </Text>
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/** Thẻ đầu trang khi chưa đăng nhập: gọn một dòng, chạm → màn Đăng nhập */
function SignInCard() {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push("/login" as Href)}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: R.lg,
        ...STICKER,
        backgroundColor: pressed ? C.card2 : C.card,
      })}
    >
      <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 52, height: 52 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontFamily: DISPLAY, fontSize: 18, fontWeight: "800", letterSpacing: -0.3 }}>{t("loginOrRegister")}</Text>
        <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{t("set.signInSub")}</Text>
      </View>
      <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />
    </Pressable>
  );
}

/** Nút lớn dẫn vào một nhóm. `wide`: chiếm cả hàng, xếp ngang như thẻ tài khoản; không thì là ô đứng, hai ô một hàng */
function Tile({ icon, title, sub, wide, onPress }: { icon: SFSymbol; title: string; sub: string; wide?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}`}
      style={({ pressed }) => [
        { padding: 16, gap: 14, borderRadius: R.lg, ...STICKER, backgroundColor: pressed ? C.card2 : C.card },
        wide ? { flexDirection: "row", alignItems: "center" } : { flex: 1 },
        pressScale(pressed),
      ]}
    >
      <IconBubble name={icon} size={48} />
      <View style={{ gap: 3, ...(wide ? { flex: 1 } : null) }}>
        <Text style={{ color: C.text, fontSize: 18, fontWeight: "700", lineHeight: 23 }}>{title}</Text>
        <Text style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{sub}</Text>
      </View>
      {wide && <SymbolView name="chevron.right" size={13} tintColor={C.muted} weight="semibold" />}
    </Pressable>
  );
}

/** Tab Thêm: mỗi nhóm một nút — tài khoản · tiện ích · cài đặt (gồm trợ giúp) · quản trị (chỉ admin) */
export default function MoreScreen() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const { tablet } = useLayout();
  return (
    <SafeAreaView style={styles.screen} edges={[]}>
      <BrandBar />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          width: "100%",
          maxWidth: FORM_MAX,
          alignSelf: "center",
          padding: 16,
          paddingTop: tablet ? 40 : 16,
          gap: 12,
          paddingBottom: 120, // chừa chỗ cho thanh tab nổi
        }}
      >
        {ready && (
          <>
            {user ? <ProfileCard key={user.id} user={user} /> : <SignInCard />}
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Tile icon="square.grid.2x2.fill" title={t("more.tools")} sub={t("more.toolsSub")} onPress={() => router.push("/tools")} />
              <Tile icon="gearshape.fill" title={t("tabs.settings")} sub={t("more.settingsSub")} onPress={() => router.push("/settings")} />
            </View>
            {user?.role === "admin" && (
              <Tile wide icon="person.2.badge.gearshape.fill" title={t("admin.section")} sub={t("more.adminSub")} onPress={() => router.push("/admin")} />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
