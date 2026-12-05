import { Image } from "expo-image";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "./Text";
import { Button, ErrorText } from "./ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useI18n, type Lang } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { C, STICKER, alpha } from "@/lib/theme";

/** Giống src/lib/notifications.ts trên web — server trả về, app chỉ hiển thị */
type NoticeLink = { href: string; label: string; sec?: "de" | "laixe" | "lid" };
type Notice = { id: string; at: number; title: string; body: string; href?: string; links?: NoticeLink[] };
type NoticeState = { seen: string[]; read: string[] };
type Inbox = NoticeState & { notices: Notice[] };

const SEC_ICON: Record<NonNullable<NoticeLink["sec"]>, SFSymbol> = {
  de: "book.fill",
  laixe: "car.fill",
  lid: "building.columns.fill",
};

/** Đường dẫn web → màn tương ứng trong app (không có thì bỏ qua) */
function appPath(href: string): Href | null {
  const path = href.split(/[?#]/)[0];
  if (path === "/tieng-duc" || path.startsWith("/tieng-duc/")) return "/";
  if (path === "/lai-xe" || path.startsWith("/lai-xe/")) return "/laixe";
  if (path === "/leben-in-deutschland" || path.startsWith("/leben-in-deutschland/")) return "/lid";
  return null;
}

function relativeTime(at: number, now: number, lang: Lang): string {
  const de = lang === "de";
  const mins = Math.floor(Math.max(0, now - at) / 60_000);
  if (mins < 1) return de ? "gerade eben" : "vừa xong";
  if (mins < 60) return de ? `vor ${mins} Min.` : `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return de ? `vor ${hours} Std.` : `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days === 1) return de ? "gestern" : "hôm qua";
  if (days < 30) return de ? `vor ${days} Tagen` : `${days} ngày trước`;
  return new Date(at).toLocaleDateString(de ? "de-DE" : "vi-VN", { day: "numeric", month: "numeric", year: "numeric" });
}

/**
 * Chuông thông báo trong BrandBar — hộp thư giống hệt web (lời chào + thông báo chung).
 * Đã thấy / đã đọc lưu trên server nên web và app luôn khớp: mở chuông là tắt số đỏ, chấm chưa đọc giữ đến khi bấm vào.
 */
export function NotificationBell({ onBand = false, accentColor }: { onBand?: boolean; accentColor?: string }) {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const uid = user?.id ?? null;
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const [prevUid, setPrevUid] = useState<number | null>(uid);
  if (prevUid !== uid) {
    setPrevUid(uid);
    setOpen(false);
    setInbox(null);
    setLoadError("");
  }

  const load = useCallback(async () => {
    if (uid === null) return;
    setLoadError("");
    try {
      setInbox(await api<Inbox>(`/notices?lang=${lang}`));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : t("api.noConnection"));
    }
  }, [uid, lang, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const save = useCallback((patch: { seen?: string[]; read?: string[] }) => {
    api<NoticeState>("/notices", { method: "POST", body: patch })
      .then((s) => setInbox((cur) => (cur ? { ...cur, ...s } : cur)))
      .catch(() => {});
  }, []);

  const readSet = useMemo(() => new Set(inbox?.read ?? []), [inbox]);
  const seenSet = useMemo(() => new Set(inbox?.seen ?? []), [inbox]);
  const notices = useMemo(() => inbox?.notices ?? [], [inbox]);

  if (!user) return null;

  const unread = notices.filter((n) => !readSet.has(n.id)).length;
  const unseen = notices.filter((n) => !readSet.has(n.id) && !seenSet.has(n.id)).length;

  const patchLocal = (field: "seen" | "read", ids: string[]) =>
    setInbox((cur) =>
      cur
        ? {
            ...cur,
            seen: [...new Set([...cur.seen, ...ids])],
            read: field === "read" ? [...new Set([...cur.read, ...ids])] : cur.read,
          }
        : cur,
    );

  const markRead = (ids: string[]) => {
    const fresh = ids.filter((id) => !readSet.has(id));
    if (!fresh.length) return;
    patchLocal("read", fresh);
    save({ read: fresh });
  };

  const openModal = () => {
    haptic.select();
    setNow(Date.now());
    setOpen(true);
    if (unseen) {
      const ids = notices.map((n) => n.id);
      patchLocal("seen", ids);
      save({ seen: ids });
    } else void load();
  };

  const go = (n: Notice, href?: string) => {
    markRead([n.id]);
    const target = href ? appPath(href) : null;
    if (target) {
      setOpen(false);
      router.push(target);
    }
  };

  return (
    <>
      <Pressable
        onPress={openModal}
        accessibilityRole="button"
        accessibilityLabel={unseen ? `${t("notice.title")} — ${t("notice.newCount", { n: unseen })}` : t("notice.title")}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 38,
          height: 38,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: onBand ? "rgba(255,255,255,0.2)" : C.border,
          backgroundColor: onBand ? (pressed ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.1)") : pressed ? C.card2 : C.card,
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <SymbolView
          name={unseen > 0 ? "bell.badge.fill" : "bell"}
          size={18}
          tintColor={onBand ? (unseen > 0 ? (accentColor ?? "#86efac") : "#ffffff") : unseen > 0 ? C.accentText : C.text}
        />
        {unseen > 0 && (
          <View
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              paddingHorizontal: 4,
              borderRadius: 9,
              backgroundColor: C.red,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{unseen > 9 ? "9+" : unseen}</Text>
          </View>
        )}
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        supportedOrientations={["portrait", "portrait-upside-down", "landscape-left", "landscape-right"]}
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={Platform.OS === "ios" ? ["bottom"] : ["top", "bottom"]}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            <Text style={{ color: C.text, fontSize: 19, fontWeight: "800" }}>{t("notice.title")}</Text>
            {unread > 0 && (
              <View style={{ borderRadius: 6, backgroundColor: C.accentSoft, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "700" }}>{t("notice.newCount", { n: unread })}</Text>
              </View>
            )}
            <View style={{ flex: 1 }} />
            {unread > 0 && (
              <Pressable
                onPress={() => markRead(notices.map((n) => n.id))}
                hitSlop={6}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, opacity: pressed ? 0.6 : 1 })}
              >
                <SymbolView name="checkmark.circle" size={14} tintColor={C.muted} />
                <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }}>{t("notice.markAll")}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("close")}>
              <SymbolView name="xmark.circle.fill" size={26} tintColor={C.muted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 12, paddingBottom: 40 }}>
            {!inbox && !loadError && <ActivityIndicator color={C.accentText} style={{ marginTop: 24 }} />}

            {!inbox && !!loadError && (
              <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, padding: 18, gap: 12 }}>
                <ErrorText>{loadError}</ErrorText>
                <Button title={t("retry")} onPress={() => void load()} />
              </View>
            )}

            {inbox && notices.length === 0 && (
              <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, padding: 24, alignItems: "center", gap: 8 }}>
                <SymbolView name="tray" size={24} tintColor={C.muted} />
                <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{t("notice.empty")}</Text>
              </View>
            )}

            {notices.length > 0 && (
              <View style={{ backgroundColor: C.card, borderRadius: 16, ...STICKER, overflow: "hidden" }}>
                {notices.map((n, i) => {
                  const fresh = !readSet.has(n.id);
                  return (
                    <Pressable
                      key={n.id}
                      onPress={() => go(n, n.href)}
                      accessibilityRole="button"
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        gap: 12,
                        paddingHorizontal: 14,
                        paddingVertical: 14,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: C.line,
                        backgroundColor: pressed ? C.card2 : fresh ? alpha(C.accent, 0.08) : "transparent",
                      })}
                    >
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
                        <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 32, height: 32 }} />
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                          <Text style={{ flex: 1, color: C.text, fontSize: 15, fontWeight: "700" }}>{n.title}</Text>
                          {fresh && (
                            <View
                              accessibilityLabel={t("notice.unread")}
                              style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: C.accent }}
                            />
                          )}
                        </View>
                        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>{n.body}</Text>
                        {!!n.links?.length && (
                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                            {n.links.map((l) => (
                              <Pressable
                                key={l.href}
                                onPress={() => go(n, l.href)}
                                accessibilityRole="button"
                                style={({ pressed }) => ({
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 6,
                                  minHeight: 32,
                                  paddingHorizontal: 10,
                                  borderRadius: 16,
                                  borderWidth: 1,
                                  borderColor: C.line,
                                  backgroundColor: pressed ? C.card2 : C.card,
                                })}
                              >
                                {l.sec && <SymbolView name={SEC_ICON[l.sec]} size={13} tintColor={C.accentText} />}
                                <Text style={{ color: C.text, fontSize: 12, fontWeight: "600" }}>{l.label}</Text>
                              </Pressable>
                            ))}
                          </View>
                        )}
                        <Text style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>{relativeTime(n.at, now, lang)}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
