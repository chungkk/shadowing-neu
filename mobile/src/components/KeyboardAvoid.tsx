import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type KeyboardAvoidingViewProps,
  type KeyboardEvent,
  type KeyboardMetrics,
  type LayoutChangeEvent,
  type LayoutRectangle,
} from "react-native";

const isZeroRect = (m: KeyboardMetrics | null | undefined) =>
  !m || (m.screenX === 0 && m.screenY === 0 && m.width === 0 && m.height === 0);

/**
 * Bọc tránh bàn phím an toàn cho iOS (thay cho KeyboardAvoidingView khi behavior="padding"):
 * RN 0.88 + SceneDelegate có lỗi khi chuyển app qua lại lúc bàn phím đang mở:
 * RCTKeyWindow() trả về nil khiến RCTKeyboardObserver gửi endCoordinates = CGRectZero ({ screenY: 0, height: 0 }),
 * làm KeyboardAvoidingView tính paddingBottom ≈ cả chiều cao màn hình và ép bẹp giao diện.
 * Ở đây bỏ qua tọa độ rỗng (giữ số đo hợp lệ gần nhất cùng bề rộng), nghe cả keyboardDidShow để tự phục hồi,
 * và kẹp paddingBottom không bao giờ vượt quá chiều cao thực của bàn phím.
 */
export function KeyboardAvoid({
  behavior = "padding",
  enabled = true,
  keyboardVerticalOffset = 0,
  style,
  onLayout,
  children,
  ...rest
}: KeyboardAvoidingViewProps & { children?: ReactNode }) {
  if (Platform.OS !== "ios" || behavior !== "padding") {
    return (
      <KeyboardAvoidingView
        behavior={behavior}
        enabled={enabled}
        keyboardVerticalOffset={keyboardVerticalOffset}
        style={style}
        onLayout={onLayout}
        {...rest}
      >
        {children}
      </KeyboardAvoidingView>
    );
  }
  return (
    <IosKeyboardPadding enabled={enabled} keyboardVerticalOffset={keyboardVerticalOffset} style={style} onLayout={onLayout} {...rest}>
      {children}
    </IosKeyboardPadding>
  );
}

function IosKeyboardPadding({
  enabled = true,
  keyboardVerticalOffset = 0,
  style,
  onLayout,
  children,
  ...rest
}: Omit<KeyboardAvoidingViewProps, "behavior"> & { children?: ReactNode }) {
  const { width: winWidth } = useWindowDimensions();
  const [bottom, setBottom] = useState(0);

  const frameRef = useRef<LayoutRectangle | null>(null);
  const kbRef = useRef<KeyboardMetrics | null>(null);
  const lastValidRef = useRef<KeyboardMetrics | null>(null);
  const bottomRef = useRef(0);
  const enabledRef = useRef(enabled);
  const offsetRef = useRef(keyboardVerticalOffset);
  const winWidthRef = useRef(winWidth);

  useEffect(() => {
    enabledRef.current = enabled;
    offsetRef.current = keyboardVerticalOffset;
    winWidthRef.current = winWidth;
  }, [enabled, keyboardVerticalOffset, winWidth]);

  const computeBottom = useCallback((kb: KeyboardMetrics | null) => {
    const frame = frameRef.current;
    if (!frame || !kb || kb.height <= 0 || kb.screenY <= 0) return 0;
    const keyboardY = kb.screenY - offsetRef.current;
    const overlap = Math.max(frame.y + frame.height - keyboardY, 0);
    // Không bao giờ vượt quá chiều cao bàn phím thực và luôn chừa vùng hiển thị tối thiểu
    const maxSafe = Math.max(0, Math.min(kb.height, frame.height - 80));
    return Math.min(overlap, maxSafe);
  }, []);

  const applyBottom = useCallback((next: number, duration?: number, easing?: string) => {
    if (bottomRef.current === next) return;
    bottomRef.current = next;
    if (enabledRef.current && duration && easing) {
      const ms = duration > 10 ? duration : 10;
      const type =
        (easing in LayoutAnimation.Types ? LayoutAnimation.Types[easing as keyof typeof LayoutAnimation.Types] : undefined) ??
        LayoutAnimation.Types.keyboard;
      LayoutAnimation.configureNext({ duration: ms, update: { duration: ms, type } });
    }
    setBottom(next);
  }, []);

  useEffect(() => {
    // Khởi tạo nếu bàn phím đang mở sẵn lúc màn hình mount
    const current = Keyboard.metrics();
    if (current && !isZeroRect(current) && current.height > 0 && current.screenY > 0) {
      kbRef.current = current;
      lastValidRef.current = current;
      applyBottom(computeBottom(current));
    }

    const onShow = (e: KeyboardEvent) => {
      const end = e.endCoordinates;
      let metrics: KeyboardMetrics | null = null;
      if (!isZeroRect(end) && end.height > 0 && end.screenY > 0) {
        metrics = end;
        lastValidRef.current = end;
      } else if (isZeroRect(end)) {
        // SceneDelegate vừa quay lại từ app khác: RCTKeyWindow() == nil → tạm dùng số đo hợp lệ cùng bề rộng
        const prev = lastValidRef.current;
        if (prev && Math.abs(prev.width - winWidthRef.current) < 4) metrics = prev;
        else return;
      } else {
        return;
      }
      kbRef.current = metrics;
      applyBottom(computeBottom(metrics), e.duration, e.easing);
    };

    const onHide = (e: KeyboardEvent) => {
      kbRef.current = null;
      applyBottom(0, e.duration, e.easing);
    };

    const subs = [
      Keyboard.addListener("keyboardWillShow", onShow),
      Keyboard.addListener("keyboardDidShow", onShow),
      Keyboard.addListener("keyboardWillHide", onHide),
      Keyboard.addListener("keyboardDidHide", onHide),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [applyBottom, computeBottom]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const prev = frameRef.current;
    const next = e.nativeEvent.layout;
    frameRef.current = next;
    if (!prev || prev.height !== next.height || prev.y !== next.y) {
      applyBottom(computeBottom(kbRef.current));
    }
    onLayout?.(e);
  };

  const bottomHeight = enabled ? bottom : 0;
  return (
    <View
      {...rest}
      onLayout={handleLayout}
      style={bottomHeight > 0 ? StyleSheet.compose(style, { paddingBottom: bottomHeight }) : style}
    >
      {children}
    </View>
  );
}
