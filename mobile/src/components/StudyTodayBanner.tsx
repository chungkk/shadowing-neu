import { usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, PanResponder, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { flushStudy } from "@/lib/study-sync";
import { C } from "@/lib/theme";
import { useReduceMotion } from "./Points";
import { Text } from "./Text";

type Today = { shadow: number; dictSentences: number; dictWords: number };

const SHOW_MS = 4000;
const HIDE_MS = 220; // lúc đang mờ đi vẫn hứng chạm: bấm trễ một nhịp không lọt xuống bài học phía sau
const MIN_AWAY_MS = 1000;
const SETTLE_MS = 600; // AuthProvider cũng nghe lúc quay lại app để mở lại hàng gửi → chờ nó chạy trước
const FLUSH_WAIT_MS = 4000;
const NONE_KEY = "study-today-none"; // "<user>:<ngày>" đã nhắc "chưa học câu nào"

// Ngoài component: đổi giao diện dựng lại cả cây (ThemeRoot), không được coi là vừa mở app
let started = false;
let leftAt = 0;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Dải báo "Hôm nay bạn đã học": hiện khi mở app và mỗi lần thoát ra rồi quay lại. Chỉ tính khi app thật sự xuống nền
 * ("background"); kéo Trung tâm điều khiển hay hộp thoại xin quyền chỉ là "inactive". Số lấy từ server nên gộp cả web; mất mạng → không hiện.
 */
export function StudyTodayBanner() {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const { top } = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const path = usePathname();
  const pathRef = useRef(path);
  const seq = useRef(0);
  const [today, setToday] = useState<Today | null>(null);
  const [anim] = useState(() => new Animated.Value(0));
  const uid = user?.id ?? null;

  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  const announce = useCallback(async (id: number) => {
    const my = ++seq.current;
    try {
      await wait(SETTLE_MS);
      await Promise.race([flushStudy(), wait(FLUSH_WAIT_MS)]); // câu vừa học trước khi thoát phải lên server đã
      const r = await api<Today>(`/progress/today?tz=${new Date().getTimezoneOffset()}`, { timeoutMs: 8000 });
      const quiet = () => my !== seq.current || AppState.currentState !== "active" || pathRef.current.startsWith("/quiz/run");
      if (quiet()) return;
      if (!r.shadow && !r.dictSentences) {
        // Chưa học gì: nhắc 1 lần mỗi ngày thôi
        const mark = `${id}:${new Date().toDateString()}`;
        if ((await SecureStore.getItemAsync(NONE_KEY).catch(() => null)) === mark || quiet()) return;
        SecureStore.setItemAsync(NONE_KEY, mark).catch(() => {});
      }
      setToday(r);
    } catch {
      // Mất mạng → lần sau
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!started) {
      started = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- gọi server xong mới hiện
      if (uid !== null) void announce(uid);
    }
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") {
        leftAt = Date.now();
        seq.current++;
        setToday(null);
      } else if (s === "active" && leftAt) {
        const away = Date.now() - leftAt;
        leftAt = 0;
        if (uid !== null && away >= MIN_AWAY_MS) void announce(uid);
      }
    });
    return () => sub.remove();
  }, [ready, uid, announce]);

  // Đăng xuất / đổi tài khoản → bỏ kết quả đang chờ
  useEffect(
    () => () => {
      seq.current++;
      setToday(null);
    },
    [uid],
  );

  const close = useCallback(() => {
    Animated.timing(anim, { toValue: 0, duration: HIDE_MS, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setToday(null);
    });
  }, [anim]);

  // Vuốt lên để gạt đi, như thông báo của iOS
  const [drag] = useState(() => new Animated.Value(0));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.min(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -20 || g.vy < -0.4) close();
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [drag, close],
  );

  const lines = !today
    ? []
    : today.shadow || today.dictSentences
      ? [
          ...(today.shadow ? [`${t("today.shadow")}: ${t("sentences", { n: today.shadow })}`] : []),
          ...(today.dictSentences ? [`${t("today.dict")}: ${t("sentences", { n: today.dictSentences })}, ${t("today.words", { n: today.dictWords })}`] : []),
        ]
      : [t("today.none")];
  const title = today && (today.shadow || today.dictSentences) ? t("today.title") : "";
  const spoken = [title, ...lines].filter(Boolean).join(". ");

  useEffect(() => {
    if (!today) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    drag.setValue(0);
    anim.setValue(reduce ? 1 : 0);
    if (!reduce) Animated.spring(anim, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true }).start();
    // Đang dùng VoiceOver: đọc lên và giữ lại tới khi người dùng tự đóng
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (!alive) return;
      if (on) AccessibilityInfo.announceForAccessibility(spoken);
      else timer = setTimeout(close, SHOW_MS);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [today, reduce, anim, drag, close, spoken]);

  if (!today) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 12, right: 12, top: top + 8, alignItems: "center", zIndex: 999 }}>
      <Animated.View
        {...pan.panHandlers}
        style={{
          width: "100%",
          maxWidth: 520,
          flexDirection: "row",
          alignItems: "center",
          borderRadius: 18,
          borderWidth: 1,
          borderColor: C.border, // nền tối gần như không thấy bóng, viền phải tự tách thẻ khỏi bài học
          backgroundColor: C.card,
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : -24, 0] }) }, { translateY: drag }],
        }}
      >
        {/* Cả thẻ là một nút đóng: chạm đâu cũng tắt, không mở trang khác */}
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={`${spoken}. ${t("close")}`}
          style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}
        >
          <SymbolView name={title ? "checkmark.seal.fill" : "book.fill"} size={26} tintColor={title ? C.okText : C.accentText} />
          <View style={{ flex: 1, gap: 2 }}>
            {!!title && <Text style={{ color: C.muted, fontSize: 13 }}>{title}</Text>}
            {lines.map((x) => (
              <Text key={x} style={{ color: C.text, fontSize: 15, lineHeight: 21, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                {x}
              </Text>
            ))}
          </View>
          <SymbolView name="xmark" size={16} tintColor={C.muted} weight="semibold" />
        </Pressable>
      </Animated.View>
    </View>
  );
}
