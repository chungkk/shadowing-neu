import { Image } from "expo-image";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { SafeAreaView } from "react-native-safe-area-context";
import { Mascot } from "./Mascot";
import { MascotLoader } from "./MascotLoader";
import { Text } from "./Text";
import { Button, ErrorText } from "./ui";
import { todayKey } from "@shared/milestones";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useI18n, type Lang } from "@/lib/i18n";
import { FORM_MAX } from "@/lib/layout";
import { onRefreshNotices } from "@/lib/notice-refresh";
import { flushStudy } from "@/lib/study-sync";
import { C, STICKER, isDark } from "@/lib/theme";

/** Giống src/lib/notifications.ts trên web — server trả về, app chỉ hiển thị */
type NoticeLink = { href: string; label: string; sec?: "de" | "laixe" | "lid" };
type Notice = { id: string; at: number; title: string; body: string; href?: string; links?: NoticeLink[] };
type NoticeState = { seen: string[]; read: string[]; deleted: string[] };
type Inbox = NoticeState & { notices: Notice[] };
/** GET /progress/today: gộp cả web lẫn app */
type Today = { shadow: number; dictSentences: number; dictWords: number };
const SETTLE_MS = 600; // AuthProvider cũng nghe lúc quay lại app để mở lại hàng gửi → chờ nó chạy trước
const FLUSH_WAIT_MS = 4000;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const isToday = (n: Notice) => n.id.startsWith("today:");

/** Thời gian còn hoàn tác được sau khi xoá */
const UNDO_MS = 7000;
const add = (list: string[], ids: string[]) => [...new Set([...list, ...ids])];

const SEC_ICON: Record<NonNullable<NoticeLink["sec"]>, SFSymbol> = {
  de: "book.fill",
  laixe: "car.fill",
  lid: "building.columns.fill",
};

/** Đường dẫn web → màn tương ứng trong app (không có thì bỏ qua). Thư "bài riêng đã xong" (id "own:<id bài>") → mở thẳng bài đó */
function appPath(href: string, noticeId: string): Href | null {
  const own = noticeId.match(/^own:(\d+)$/);
  if (own) return `/lesson/${own[1]}`;
  const path = href.split(/[?#]/)[0];
  if (path === "/tieng-duc" || path.startsWith("/tieng-duc/")) return "/";
  if (path === "/stats") return "/stats";
  if (path === "/ngu-phap") return "/grammar";
  if (path.startsWith("/ngu-phap/")) return `/grammar/${path.slice("/ngu-phap/".length)}`;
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
 * Chuông thông báo trong BrandBar — hộp thư giống web: chạm để mở thư ra đọc, đọc xong xoá được
 * (nút Xoá trong thư, vuốt sang trái, hoặc xoá hết thư đã đọc), có hoàn tác.
 * Đã thấy / đã đọc / đã xoá lưu trên server nên web và app luôn khớp: mở chuông là tắt số đỏ.
 */
export function NotificationBell() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const uid = user?.id ?? null;
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [today, setToday] = useState<{ day: string; study: Today } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null); // thư đang mở đọc
  const [undo, setUndo] = useState<string[]>([]); // thư vừa xoá, còn hoàn tác được
  const edits = useRef(0); // đang tải mà người học vừa đọc / xoá thì bỏ kết quả tải cũ
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // ghi lần lượt: xoá rồi hoàn tác không bị đảo thứ tự

  const [prevUid, setPrevUid] = useState<number | null>(uid);
  if (prevUid !== uid) {
    setPrevUid(uid);
    setOpen(false);
    setInbox(null);
    setToday(null);
    setLoadError("");
    setOpenId(null);
    setUndo([]);
  }

  const load = useCallback(async () => {
    if (uid === null) return;
    setLoadError("");
    const started = edits.current;
    try {
      await queue.current;
      const data = await api<Inbox>(`/notices?lang=${lang}`);
      if (edits.current === started) setInbox({ ...data, deleted: data.deleted ?? [] }); // server cũ chưa có phần xoá
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : t("api.noConnection"));
    }
  }, [uid, lang, t]);

  useFocusEffect(
    useCallback(() => {
      let on = true;
      const loadToday = async () => {
        if (uid === null) return;
        try {
          await wait(SETTLE_MS);
          await Promise.race([flushStudy(), wait(FLUSH_WAIT_MS)]); // câu vừa học phải lên server đã
          const day = todayKey();
          const study = await api<Today>(`/progress/today?tz=${new Date().getTimezoneOffset()}`, { timeoutMs: 8000 });
          if (on) setToday({ day, study });
        } catch {
          // Mất mạng → lần sau
        }
      };
      const refresh = () => {
        void load();
        void loadToday();
      };
      refresh();
      const off = onRefreshNotices(() => void load());
      const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
      return () => {
        on = false;
        off();
        sub.remove();
      };
    }, [load, uid]),
  );

  /** Đổi ngay trên màn hình rồi ghi lên server; ghi lỗi thì tải lại cho đúng với server */
  const update = useCallback(
    (patch: Partial<NoticeState> & { restored?: string[] }) => {
      edits.current++;
      const { seen = [], read = [], deleted = [], restored = [] } = patch;
      setInbox(
        (cur) =>
          cur && {
            ...cur,
            seen: add(cur.seen, [...seen, ...read, ...deleted]),
            read: add(cur.read, read),
            deleted: add(cur.deleted, deleted).filter((id) => !restored.includes(id)),
          },
      );
      queue.current = queue.current.then(() =>
        api("/notices", { method: "POST", body: patch }).catch(() => void setTimeout(load)),
      );
    },
    [load],
  );

  useEffect(() => {
    if (!undo.length) return;
    const timer = setTimeout(() => setUndo([]), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const readSet = useMemo(() => new Set(inbox?.read ?? []), [inbox]);
  const seenSet = useMemo(() => new Set(inbox?.seen ?? []), [inbox]);
  // Thư "Hôm nay bạn đã học": mỗi ngày 1 thư ở trên cùng, số câu cập nhật dần; đọc hay xoá rồi thì hôm sau mới có thư mới
  const todayNotice = useMemo((): Notice | null => {
    if (!today) return null;
    const { shadow, dictSentences, dictWords } = today.study;
    const id = `today:${today.day}`;
    if (!shadow && !dictSentences)
      return { id, at: 0, title: t("today.none"), body: t("today.noneHint"), links: [{ href: "/tieng-duc", label: t("library.title"), sec: "de" }] };
    const body = [
      shadow && `${t("today.shadow")}: ${t("sentences", { n: shadow })}`,
      dictSentences && `${t("today.dict")}: ${t("sentences", { n: dictSentences })}, ${t("today.words", { n: dictWords })}`,
    ];
    return { id, at: 0, title: t("today.title"), body: body.filter(Boolean).join("\n"), links: [{ href: "/stats", label: t("stats.title") }] };
  }, [today, t]);
  const notices = useMemo(
    () => (inbox ? [...(todayNotice ? [todayNotice] : []), ...inbox.notices].filter((n) => !inbox.deleted.includes(n.id)) : []),
    [inbox, todayNotice],
  );

  if (!user) return null;

  const unread = notices.filter((n) => !readSet.has(n.id));
  const readOnes = notices.filter((n) => readSet.has(n.id));
  const unseen = unread.filter((n) => !seenSet.has(n.id)).length;

  const markRead = (list: Notice[]) => {
    const ids = list.filter((n) => !readSet.has(n.id)).map((n) => n.id);
    if (ids.length) update({ read: ids });
  };

  const remove = (list: Notice[]) => {
    haptic.tap();
    const ids = list.map((n) => n.id);
    update({ deleted: ids });
    setUndo(ids);
    setOpenId(null);
  };

  const restore = () => {
    haptic.select();
    update({ restored: undo });
    setUndo([]);
  };

  const close = () => {
    setOpen(false);
    setUndo([]);
  };

  const openModal = () => {
    haptic.select();
    setNow(Date.now());
    setOpen(true);
    // Mở sẵn thư mới nhất chưa đọc (thư hôm nay nhường thư khác): nút của nó bấm được ngay
    const first = unread.find((n) => !isToday(n)) ?? unread[0];
    setOpenId(first?.id ?? null);
    if (first) update({ seen: notices.map((n) => n.id), read: [first.id] });
    else void load();
  };

  const toggleNotice = (n: Notice) => {
    setOpenId(openId === n.id ? null : n.id);
    markRead([n]);
  };

  const go = (n: Notice, href: string) => {
    const target = appPath(href, n.id);
    if (!target) return;
    close();
    router.push(target);
  };

  const foot = {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  } as const;

  return (
    <>
      <Pressable
        onPress={openModal}
        accessibilityRole="button"
        accessibilityLabel={unseen ? `${t("notice.title")} — ${t("notice.newCount", { n: unseen })}` : t("notice.title")}
        hitSlop={8}
        style={({ pressed }) => ({
          width: 30,
          height: 38,
          opacity: pressed ? 0.6 : 1,
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <SymbolView
          name="bell"
          size={20}
          tintColor={C.text}
        />
        {unseen > 0 && (
          <View
            style={{
              position: "absolute",
              top: 0,
              right: -4,
              minWidth: 18,
              height: 18,
              paddingHorizontal: 4,
              borderRadius: 9,
              backgroundColor: isDark() ? C.redDark : C.red,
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
        onRequestClose={close}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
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
            {unread.length > 0 && (
              <View style={{ borderRadius: 6, backgroundColor: C.accentSoft, paddingHorizontal: 6, paddingVertical: 2 }}>
                <Text style={{ color: C.accentText, fontSize: 12, fontWeight: "700" }}>{t("notice.unreadCount", { n: unread.length })}</Text>
              </View>
            )}
            <View style={{ flex: 1 }} />
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("close")}>
              <SymbolView name="xmark.circle.fill" size={26} tintColor={C.muted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ width: "100%", maxWidth: FORM_MAX, alignSelf: "center", padding: 16, gap: 12, paddingBottom: 40 }}>
            {!inbox && !loadError && <MascotLoader style={{ marginTop: 24 }} />}

            {!inbox && !!loadError && (
              <View style={{ backgroundColor: C.card, borderRadius: 20, ...STICKER, padding: 18, gap: 12 }}>
                <ErrorText>{loadError}</ErrorText>
                <Button title={t("retry")} onPress={() => void load()} />
              </View>
            )}

            {inbox && notices.length === 0 && (
              <View style={{ backgroundColor: C.card, borderRadius: 20, ...STICKER, padding: 24, alignItems: "center", gap: 8 }}>
                <Mascot size={64} />
                <Text style={{ color: C.text, fontSize: 15, fontWeight: "700" }}>{t("notice.empty")}</Text>
              </View>
            )}

            {notices.length > 0 && (
              <View style={{ backgroundColor: C.card, borderRadius: 20, ...STICKER, overflow: "hidden" }}>
                {notices.map((n, i) => {
                  const fresh = !readSet.has(n.id);
                  const expanded = openId === n.id;
                  return (
                    <ReanimatedSwipeable
                      key={n.id}
                      friction={1.5}
                      rightThreshold={44}
                      overshootRight={false}
                      containerStyle={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: C.line }}
                      renderRightActions={() => (
                        <Pressable
                          onPress={() => remove([n])}
                          accessibilityRole="button"
                          accessibilityLabel={`${t("notice.delete")}: ${n.title}`}
                          style={({ pressed }) => ({
                            width: 88,
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 4,
                            backgroundColor: C.redDark,
                            opacity: pressed ? 0.8 : 1,
                          })}
                        >
                          <SymbolView name="trash" size={18} tintColor="#fff" />
                          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{t("notice.delete")}</Text>
                        </Pressable>
                      )}
                    >
                      <View style={{ backgroundColor: C.card }}>
                        <Pressable
                          onPress={() => toggleNotice(n)}
                          accessibilityRole="button"
                          accessibilityState={{ expanded }}
                          accessibilityActions={[{ name: "delete", label: t("notice.delete") }]}
                          onAccessibilityAction={(e) => e.nativeEvent.actionName === "delete" && remove([n])}
                          style={({ pressed }) => ({
                            flexDirection: "row",
                            gap: 12,
                            paddingHorizontal: 14,
                            paddingTop: 14,
                            paddingBottom: expanded ? 4 : 14,
                            backgroundColor: pressed ? C.card2 : C.card,
                          })}
                        >
                          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" }}>
                            <Image source={require("@/assets/images/mascot.svg")} alt="" style={{ width: 32, height: 32 }} />
                          </View>
                          <View style={{ flex: 1, gap: 3 }}>
                            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                              <Text
                                numberOfLines={expanded ? undefined : 1}
                                style={{ flex: 1, color: C.text, fontSize: 15, fontWeight: fresh ? "800" : "500" }}
                              >
                                {n.title}
                              </Text>
                              {fresh && (
                                <View
                                  accessibilityLabel={t("notice.unread")}
                                  style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: C.accent }}
                                />
                              )}
                              <SymbolView name={expanded ? "chevron.up" : "chevron.down"} size={12} tintColor={C.muted} style={{ marginTop: 4 }} />
                            </View>
                            {!expanded && (
                              <Text numberOfLines={1} style={{ color: C.muted, fontSize: 13 }}>
                                {n.body.replace("\n", " · ")}
                              </Text>
                            )}
                            <Text style={{ color: C.muted, fontSize: 11 }}>{isToday(n) ? t("today.day") : relativeTime(n.at, now, lang)}</Text>
                          </View>
                        </Pressable>
                        {expanded && (
                          <View style={{ paddingLeft: 66, paddingRight: 14, paddingBottom: 12, gap: 10 }}>
                            <Text style={{ color: C.text, fontSize: 14, lineHeight: 21 }}>{n.body}</Text>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                              {n.links
                                ?.filter((l) => appPath(l.href, n.id))
                                .map((l) => (
                                  <Pressable
                                    key={l.href}
                                    onPress={() => go(n, l.href)}
                                    accessibilityRole="button"
                                    hitSlop={{ top: 4, bottom: 4 }}
                                    style={({ pressed }) => ({
                                      flexDirection: "row",
                                      alignItems: "center",
                                      gap: 6,
                                      minHeight: 36,
                                      paddingHorizontal: 12,
                                      borderRadius: 18,
                                      borderWidth: 1,
                                      borderColor: C.line,
                                      backgroundColor: pressed ? C.card2 : C.card,
                                    })}
                                  >
                                    {l.sec && <SymbolView name={SEC_ICON[l.sec]} size={13} tintColor={C.accentText} />}
                                    <Text style={{ color: C.text, fontSize: 13, fontWeight: "600" }}>{l.label}</Text>
                                  </Pressable>
                                ))}
                              <FootButton icon="trash" label={t("notice.delete")} onPress={() => remove([n])} right />
                            </View>
                          </View>
                        )}
                      </View>
                    </ReanimatedSwipeable>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {undo.length > 0 ? (
            <View accessibilityLiveRegion="polite" style={foot}>
              <Text style={{ flex: 1, color: C.text, fontSize: 14 }}>{t("notice.deleted", { n: undo.length })}</Text>
              <Pressable
                onPress={restore}
                accessibilityRole="button"
                style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}
              >
                <Text style={{ color: C.accentText, fontSize: 14, fontWeight: "700" }}>{t("notice.undo")}</Text>
              </Pressable>
            </View>
          ) : (
            notices.length > 1 && (
              <View style={foot}>
                {unread.length > 0 && <FootButton icon="checkmark.circle" label={t("notice.markAll")} onPress={() => markRead(notices)} />}
                {readOnes.length > 0 && <FootButton icon="trash" label={t("notice.clearRead")} onPress={() => remove(readOnes)} right />}
              </View>
            )
          )}
        </SafeAreaView>
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}

/** Nút chữ nhỏ có biểu tượng (Xoá, Đánh dấu đã đọc…) */
function FootButton({ icon, label, onPress, right }: { icon: SFSymbol; label: string; onPress: () => void; right?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        minHeight: 44,
        paddingHorizontal: 6,
        marginLeft: right ? "auto" : 0,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <SymbolView name={icon} size={14} tintColor={C.muted} />
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
