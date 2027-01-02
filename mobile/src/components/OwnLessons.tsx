import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, AppState, Keyboard, View } from "react-native";
import type { LessonAccess } from "@shared/lesson-lock";
import { extractVideoId } from "@shared/youtube-id";
import { DISPLAY, Text } from "@/components/Text";
import { Button, Card, ErrorText, Input } from "@/components/ui";
import { api, type LessonSummary, type OwnPending, type OwnStatus } from "@/lib/api";
import { haptic } from "@/lib/haptics";
import { serverError, useI18n } from "@/lib/i18n";
import { refreshNotices } from "@/lib/notice-refresh";
import { setPointsTotal, usePoints } from "@/lib/points";
import { C } from "@/lib/theme";

const POLL_MS = 20_000;
const fmt = (n: number) => n.toLocaleString("vi-VN");

type Made = { started?: true; creatable?: true; slug?: string; title?: string; access?: LessonAccess };
type Found = { videoId: string; title: string; access?: LessonAccess };

/** Còn bài đang làm → hỏi lại server khi màn đang mở; có thay đổi thì tải lại thư viện */
export function useOwnPendingPoll(userId: number | undefined, pending: OwnPending[], reload: () => Promise<unknown>) {
  const key = JSON.stringify(pending);
  const waiting = pending.some((p) => p.state !== "error");
  useFocusEffect(
    useCallback(() => {
      if (!waiting || userId === undefined) return;
      let on = true;
      const check = () => {
        if (AppState.currentState !== "active") return;
        api<OwnStatus>("/lessons/own").then(
          (s) => {
            if (!on || JSON.stringify(s.pending) === key) return;
            setPointsTotal(userId, s.points); // tạo được bài thì server mới trừ Exp
            void reload();
            refreshNotices();
          },
          () => {},
        );
      };
      check();
      const timer = setInterval(check, POLL_MS);
      const sub = AppState.addEventListener("change", (s) => s === "active" && check());
      return () => {
        on = false;
        clearInterval(timer);
        sub.remove();
      };
    }, [waiting, userId, key, reload]),
  );
}

/** Các bài riêng chưa học được: đang làm, hoặc lỗi trong 24 giờ qua */
export function OwnPendingList({ pending, onRetry, busy }: { pending: OwnPending[]; onRetry?: (videoId: string) => void; busy?: boolean }) {
  const { t } = useI18n();
  if (!pending.length) return null;
  return (
    <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
      {pending.map((p) => {
        const failed = p.state === "error";
        return (
          <View key={p.videoId} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {failed ? <SymbolView name="exclamationmark.circle.fill" size={20} tintColor={C.redText} /> : <ActivityIndicator color={C.muted} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>
                {p.title}
              </Text>
              <Text style={{ color: failed ? C.redText : C.muted, fontSize: 13, lineHeight: 19 }}>
                {failed ? `${serverError(p.error)} ${t("own.notCharged")}` : t(p.state === "working" ? "own.working" : "own.polish")}
              </Text>
            </View>
            {failed && onRetry && <Button title={t("retry")} disabled={busy} onPress={() => onRetry(p.videoId)} />}
          </View>
        );
      })}
      {pending.some((p) => p.state !== "error") && <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>{t("own.wait")}</Text>}
    </View>
  );
}

/** Ô dán link YouTube để tạo bài riêng (trả Exp) — làm xong thì bài nằm trong thư viện */
export function OwnLessonForm({
  userId,
  status,
  lessons,
  reload,
}: {
  userId: number;
  status: OwnStatus;
  /** Mọi bài người này thấy được (kho + bài riêng), để mở bài đã có sẵn */
  lessons: LessonSummary[];
  reload: () => Promise<unknown>;
}) {
  const { t } = useI18n();
  const points = usePoints(userId) ?? status.points;
  const { price, pending } = status;
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  useOwnPendingPoll(userId, pending, reload);

  const missing = price - points;
  const target = found && lessons.find((l) => l.videoId === found.videoId);

  const send = async (link: string, check: boolean) => {
    setBusy(true);
    try {
      const r = await api<Made>("/lessons/own", { method: "POST", body: { url: link, check }, timeoutMs: 20_000 });
      if (r.slug) {
        const videoId = extractVideoId(link)!;
        setFound({ videoId, title: r.title ?? "", access: r.access });
        if (!lessons.some((l) => l.videoId === videoId)) await reload(); // bài vừa có, danh sách trên máy còn cũ
      } else if (check) {
        Alert.alert(t("own.confirmTitle", { price: fmt(price) }), t("own.confirmBody", { points: fmt(points) }), [
          { text: t("cancel"), style: "cancel" },
          { text: t("own.confirmOk", { price: fmt(price) }), onPress: () => void send(link, false) },
        ]);
      } else {
        haptic.success();
        setUrl("");
        await reload();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (link: string) => {
    if (busy) return;
    Keyboard.dismiss();
    setError("");
    setFound(null);
    if (!extractVideoId(link)) return setError(t("own.badLink"));
    void send(link, price > 0); // video đã có bài thì chỉ tới bài đó, không hỏi dùng Exp
  };

  return (
    <Card style={{ width: "100%" }}>
      <Text accessibilityRole="header" style={{ color: C.text, fontFamily: DISPLAY, fontSize: 18, fontWeight: "800" }}>
        {t("own.title")}
      </Text>
      <Input
        placeholder={t("own.placeholder")}
        value={url}
        onChangeText={(v) => {
          setUrl(v);
          setError("");
          setFound(null);
        }}
        editable={!busy}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        clearButtonMode="while-editing"
        returnKeyType="go"
        onSubmitEditing={() => url.trim() && submit(url)}
      />
      <Button
        title={missing > 0 ? t("own.check") : price > 0 ? t("own.createFor", { price: fmt(price) }) : t("own.create")}
        variant="primary"
        disabled={!url.trim()}
        loading={busy}
        onPress={() => submit(url)}
      />
      <ErrorText>{error}</ErrorText>
      {found && (
        <View style={{ gap: 10 }} accessibilityLiveRegion="polite">
          <View style={{ gap: 2 }}>
            <Text style={{ color: C.muted, fontSize: 14 }}>{t(found.access === "unlocked" ? "own.inLibrary" : "own.inStore")}</Text>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{found.title}</Text>
          </View>
          {target && <Button title={t(found.access === "locked" ? "own.view" : "own.study")} onPress={() => router.push(`/lesson/${target.id}`)} />}
        </View>
      )}
      <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>
        {t("own.note")}
        {missing > 0 && ` ${t("own.short", { price: fmt(price), missing: fmt(missing) })}`}
      </Text>
      <OwnPendingList pending={pending} onRetry={submit} busy={busy || missing > 0} />
    </Card>
  );
}
