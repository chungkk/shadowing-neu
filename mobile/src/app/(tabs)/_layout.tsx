import { useEffect } from "react";
import { AppState } from "react-native";
import { NativeTabs } from "expo-router/native-tabs";
import { C } from "@/lib/theme";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setDueCount, useDueCount } from "@/lib/due";

export default function TabLayout() {
  const { t } = useI18n();
  const { user } = useAuth();
  const due = useDueCount();

  const uid = user?.id ?? null;

  // Badge tab Tiếng Đức (từ đến hạn ôn): tải số mục đến hạn lúc mở app và mỗi lần quay lại app (số đến hạn đổi theo thời gian)
  useEffect(() => {
    if (uid === null) {
      setDueCount(0);
      return;
    }
    let alive = true;
    const load = () =>
      api<{ notebook: { due: number } | null }>("/vocab/decks")
        .then((r) => {
          if (alive) setDueCount(r.notebook?.due ?? 0);
        })
        .catch(() => {});
    load();
    const sub = AppState.addEventListener("change", (s) => s === "active" && load());
    return () => {
      alive = false;
      sub.remove();
    };
  }, [uid]);

  return (
    // Không bật sidebarAdaptable vì trên iPadOS 18+ thanh tab nổi ở mép trên sẽ đè lên BrandBar
    <NativeTabs tintColor={C.accentText} backgroundColor={C.background} labelStyle={{ color: C.muted }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t("tabs.lessons")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "books.vertical", selected: "books.vertical.fill" }} md="school" />
        {due > 0 && <NativeTabs.Trigger.Badge>{due > 99 ? "99+" : String(due)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tools">
        <NativeTabs.Trigger.Label>{t("more.tools")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }} md="grid_view" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>{t("tabs.more")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "ellipsis.circle", selected: "ellipsis.circle.fill" }} md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
