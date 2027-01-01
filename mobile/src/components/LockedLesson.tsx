import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { FREE_PICKS, type LockInfo } from "@shared/lesson-lock";
import { ExpIcon } from "@/components/Points";
import { Text } from "@/components/Text";
import { Button, LevelBadge } from "@/components/ui";
import { api, thumb, type LessonSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { showError } from "@/lib/dialogs";
import { useI18n } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { setPointsTotal } from "@/lib/points";
import { C } from "@/lib/theme";

export type Locked = { lesson: LessonSummary; lock: LockInfo };
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn bài chưa có trong thư viện: chọn miễn phí / đổi Exp để thêm (khách → đăng nhập). `onUnlocked` tải lại bài */
export function LockedLesson({ lesson, lock, onUnlocked }: Locked & { onUnlocked: () => Promise<unknown> }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const free = lock.picksLeft > 0;
  const missing = free ? 0 : lock.price - lock.points;

  const buy = async () => {
    setBusy(true);
    try {
      const r = await api<{ lock: LockInfo }>(`/lessons/${lesson.id}/unlock`, { method: "POST" });
      if (user) setPointsTotal(user.id, r.lock.points);
      await onUnlocked();
    } catch (e) {
      showError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const confirm = () =>
    Alert.alert(lesson.title, free ? t("lock.pickConfirm", { n: lock.picksLeft }) : t("lock.buyConfirm", { price: fmt(lock.price), points: fmt(lock.points) }), [
      { text: t("cancel"), style: "cancel" },
      { text: t("lock.unlock"), onPress: () => void buy() },
    ]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 20, gap: 14 }}>
      <View style={{ borderRadius: 16, overflow: "hidden", backgroundColor: "#000" }}>
        <Image source={thumb(lesson.videoId, "hq", lesson.coverUrl)} alt="" style={{ width: "100%", aspectRatio: 16 / 9, opacity: 0.45 }} contentFit="cover" />
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <SymbolView name="lock.fill" size={40} tintColor="#fff" />
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <Text style={{ flex: 1, color: C.text, fontSize: 20, fontWeight: "800" }}>{lesson.title}</Text>
        <LevelBadge level={lesson.level} />
      </View>
      {!!lesson.description && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{lesson.description}</Text>}
      <Text style={{ color: C.text, fontSize: 16, fontWeight: "800" }}>{t("lock.title")}</Text>
      {!lock.loggedIn ? (
        <>
          <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21 }}>{t("lock.guest", { n: FREE_PICKS })}</Text>
          <Button title={t("loginOrRegister")} variant="primary" onPress={() => router.push("/login")} />
        </>
      ) : free ? (
        <>
          <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21 }}>{t("lock.pickLeft", { n: lock.picksLeft })}</Text>
          <Button title={t("lock.pickAction")} variant="primary" loading={busy} onPress={confirm} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ExpIcon size={18} />
            <Text style={{ flex: 1, color: C.muted, fontSize: 15, lineHeight: 21 }}>{t("lock.price", { price: fmt(lock.price), points: fmt(lock.points) })}</Text>
          </View>
          {missing > 0 && <Text style={{ color: C.muted, fontSize: 14, lineHeight: 20 }}>{t("lock.short")}</Text>}
          <Button
            title={missing > 0 ? t("lock.needMore", { n: fmt(missing) }) : t("lock.buyAction", { price: fmt(lock.price) })}
            variant="primary"
            disabled={missing > 0}
            loading={busy}
            onPress={confirm}
          />
        </>
      )}
    </ScrollView>
  );
}
