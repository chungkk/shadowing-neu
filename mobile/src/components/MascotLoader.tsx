import { Image } from "expo-image";
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, View, type ImageSourcePropType, type ViewStyle } from "react-native";
import { useI18n } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { Mascot, useLoop } from "./Mascot";
import { useReduceMotion } from "./Points";
import { SkeletonRow } from "./SkeletonRow";
import { Text } from "./Text";

const PARTS = {
  branch: require("@/assets/images/mascot-loading/branch.png"),
  leaf: require("@/assets/images/mascot-loading/leaf.png"),
  tail: require("@/assets/images/mascot-loading/tail.png"),
  body: require("@/assets/images/mascot-loading/body.png"),
  head: require("@/assets/images/mascot-loading/head.png"),
  mouth: require("@/assets/images/mascot-loading/mouth.png"),
  pompom: require("@/assets/images/mascot-loading/pompom.png"),
  eyeL: require("@/assets/images/mascot-loading/eye-l.png"),
  eyeR: require("@/assets/images/mascot-loading/eye-r.png"),
  joy: require("@/assets/images/mascot-loading/joy.png"),
  tongue: require("@/assets/images/mascot-loading/tongue.png"),
  tip: require("@/assets/images/mascot-loading/tip.png"),
  legL: require("@/assets/images/mascot-loading/leg-l.png"),
  legR: require("@/assets/images/mascot-loading/leg-r.png"),
} satisfies Record<string, ImageSourcePropType>;
const TILES = [
  require("@/assets/images/mascot-loading/tile-1.png"),
  require("@/assets/images/mascot-loading/tile-2.png"),
  require("@/assets/images/mascot-loading/tile-3.png"),
];

// Khung vẽ của scripts/make-mascot.mjs: viewBox -55 20 975 975, nhóm linh vật translate(64 -14) scale(.97)
const VIEW = 975;
const at = (x: number, y: number) => `${((119 + 0.97 * x) / VIEW) * 100}% ${((0.97 * y - 34) / VIEW) * 100}%`;

type Stop = [percent: number, value: number];
const inOut = Easing.inOut(Easing.ease);

/** Mốc % như @keyframes → bảng nội suy. Native driver không nhận easing trong interpolate nên lấy mẫu sẵn đường cong */
function track(stops: Stop[], ease = true) {
  const input: number[] = [];
  const output: number[] = [];
  stops.forEach(([p, v], i) => {
    const next = stops[i + 1];
    const steps = ease && next && next[1] !== v ? 6 : 1;
    for (let k = 0; k < steps; k++) {
      input.push((p + ((next?.[0] ?? p) - p) * (k / steps)) / 100);
      output.push(v + ((next?.[1] ?? v) - v) * inOut(k / steps));
    }
  });
  return { input, output };
}
type Track = ReturnType<typeof track>;

// Cùng số với LOADING_STYLE trong scripts/make-mascot.mjs — sửa một bên thì sửa cả bên kia
const K = {
  leaf: track([[0, 0], [40, -12], [60, 6], [100, 0]]),
  tail: track([[0, 0], [30, 9], [42, -5], [70, 7], [100, 0]]),
  bodyX: track([[0, 1], [30, 0.98], [48, 1], [60, 1.035], [74, 0.99], [100, 1]]),
  bodyY: track([[0, 1], [30, 1.015], [48, 1], [60, 1.035], [74, 0.99], [100, 1]]),
  legL: track([[0, 0], [60, 0], [68, -12], [76, 0], [100, 0]]),
  legR: track([[0, 0], [72, 0], [80, -12], [88, 0], [100, 0]]),
  head: track([[0, 0], [30, 5], [36, -3], [46, -3], [56, 2], [64, -1], [80, 3], [100, 0]]),
  mouth: track([[0, 1], [46, 1], [52, 0.5], [58, 0.85], [64, 0.5], [70, 0.85], [76, 0.5], [82, 1], [100, 1]]),
  pompom: track([[0, 0], [30, -12], [40, 20], [54, -10], [68, 12], [84, -5], [100, 0]]),
  eyeLX: track([[0, 44], [12, -14], [49, -14], [49.1, 44], [100, 44]]),
  eyeLY: track([[0, -20], [12, 14], [49, 14], [49.1, -20], [100, -20]]),
  eyeRX: track([[0, -12], [6, -12], [18, -16], [49, -16], [49.1, -12], [100, -12]]),
  eyeRY: track([[0, -22], [6, -22], [18, 14], [49, 14], [49.1, -22], [100, -22]]),
  joy: track([[0, 0], [49, 0], [49.1, 1], [77, 1], [77.1, 0], [100, 0]], false),
  open: track([[0, 1], [49, 1], [49.1, 0], [77, 0], [77.1, 1], [100, 1]], false),
  tongue: track([[0, 0], [33, 0], [38, 1], [40, 1], [48, 0], [100, 0]], false),
  tipX: track([[0, 368], [33, 368], [38, 0], [40, 0], [48, 368], [100, 368]], false),
  tipY: track([[0, 32], [33, 32], [38, 0], [40, 0], [48, 32], [100, 32]], false),
  tipOn: track([[0, 0], [33, 0], [33.1, 1], [47.9, 1], [48, 0], [100, 0]], false),
};
// Ô chữ: mỗi chữ chiếm 1/3 vòng 7,2 giây
const T = {
  scale: track([[0, 0], [4, 1.12], [6, 1], [13.33, 1], [16, 0.42], [16.1, 0], [100, 0]], false),
  rotate: track([[0, -25], [4, 6], [6, 0], [100, 0]], false),
  x: track([[0, 0], [12.6, 0], [13.33, -4], [16, 368], [100, 368]], false),
  y: track([[0, -30], [4, 0], [6, 0], [9, -9], [12.6, 0], [13.33, 0], [16, 32], [100, 32]], false),
  on: track([[0, 1], [16, 1], [16.1, 0], [100, 0]], false),
};

const CYCLE_MS = 7200;

/** Linh vật lúc tải: thấy ô chữ Ä, Ö, ß thì phóng lưỡi bắt rồi nhai. Mọi bộ phận chạy theo một đồng hồ nên lưỡi luôn chạm đúng ô chữ */
export function LoadingMascot({ size }: { size: number }) {
  const clock = useLoop(CYCLE_MS);
  const [{ beat, tiles }] = useState(() => ({
    beat: Animated.modulo(Animated.multiply(clock, 3), 1),
    tiles: TILES.map((_, i) => Animated.modulo(Animated.add(clock, (3 - i) / 3), 1)),
  }));
  const px = (0.97 / VIEW) * size;
  type Clock = typeof beat;
  const num = (c: Clock, { input, output }: Track, unit = 1) => c.interpolate({ inputRange: input, outputRange: output.map((v) => v * unit) });
  const deg = (c: Clock, { input, output }: Track) => c.interpolate({ inputRange: input, outputRange: output.map((v) => `${v}deg`) });
  const fill = { width: size, height: size };
  const layer = { position: "absolute", top: 0, left: 0, ...fill } as const;
  return (
    <View pointerEvents="none" style={fill}>
      <Image source={PARTS.branch} style={layer} />
      <Animated.View style={[layer, { transformOrigin: at(215, 700), transform: [{ rotate: deg(beat, K.leaf) }] }]}>
        <Image source={PARTS.leaf} style={fill} />
      </Animated.View>
      <Animated.View style={[layer, { transformOrigin: at(770, 700), transform: [{ rotate: deg(beat, K.tail) }] }]}>
        <Image source={PARTS.tail} style={fill} />
      </Animated.View>
      <Animated.View style={[layer, { transformOrigin: at(660, 740), transform: [{ scaleX: num(beat, K.bodyX) }, { scaleY: num(beat, K.bodyY) }] }]}>
        <Image source={PARTS.body} style={fill} />
      </Animated.View>
      <Animated.View style={[layer, { transformOrigin: at(590, 560), transform: [{ rotate: deg(beat, K.head) }] }]}>
        <Image source={PARTS.head} style={layer} />
        <Animated.View style={[layer, { transformOrigin: at(410, 450), transform: [{ scaleY: num(beat, K.mouth) }] }]}>
          <Image source={PARTS.mouth} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { transformOrigin: at(672, 200), transform: [{ rotate: deg(beat, K.pompom) }] }]}>
          <Image source={PARTS.pompom} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { opacity: num(beat, K.open), transform: [{ translateX: num(beat, K.eyeLX, px) }, { translateY: num(beat, K.eyeLY, px) }] }]}>
          <Image source={PARTS.eyeL} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { opacity: num(beat, K.open), transform: [{ translateX: num(beat, K.eyeRX, px) }, { translateY: num(beat, K.eyeRY, px) }] }]}>
          <Image source={PARTS.eyeR} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { opacity: num(beat, K.joy) }]}>
          <Image source={PARTS.joy} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { transformOrigin: at(330, 505), transform: [{ rotate: "5deg" }, { scaleX: num(beat, K.tongue) }] }]}>
          <Image source={PARTS.tongue} style={fill} />
        </Animated.View>
        <Animated.View style={[layer, { opacity: num(beat, K.tipOn), transform: [{ translateX: num(beat, K.tipX, px) }, { translateY: num(beat, K.tipY, px) }] }]}>
          <Image source={PARTS.tip} style={fill} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[layer, { transform: [{ translateY: num(beat, K.legL, px) }] }]}>
        <Image source={PARTS.legL} style={fill} />
      </Animated.View>
      <Animated.View style={[layer, { transform: [{ translateY: num(beat, K.legR, px) }] }]}>
        <Image source={PARTS.legR} style={fill} />
      </Animated.View>
      {tiles.map((c, i) => (
        <Animated.View
          key={i}
          style={[
            layer,
            {
              transformOrigin: at(-38, 473),
              opacity: num(c, T.on),
              transform: [{ translateX: num(c, T.x, px) }, { translateY: num(c, T.y, px) }, { scale: num(c, T.scale) }, { rotate: deg(c, T.rotate) }],
            },
          ]}
        >
          <Image source={TILES[i]} style={fill} />
        </Animated.View>
      ))}
    </View>
  );
}

const DELAY_MS = 250; // tải xong ngay thì khỏi hiện, đỡ chớp

/** Đang tải cả màn / cả danh sách. Nút bấm và chỗ nhỏ vẫn dùng ActivityIndicator */
export function MascotLoader({ size = 128, style }: { size?: number; style?: ViewStyle }) {
  const { t } = useI18n();
  const reduce = useReduceMotion();
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(fade, { toValue: 1, duration: 200, delay: DELAY_MS, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [fade]);
  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel={t("loading")} style={[{ alignItems: "center", gap: 4, opacity: fade }, style]}>
      {reduce ? <Mascot size={size} /> : <LoadingMascot size={size} />}
      <Text style={{ color: C.muted, fontSize: 14, fontWeight: "600" }}>{t("loading")}</Text>
    </Animated.View>
  );
}

function Pulse({ children }: { children: ReactNode }) {
  const v = useLoop(1600, { back: true });
  return <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) }}>{children}</Animated.View>;
}

/** Danh sách bài đang tải: khung xương thở nhẹ, linh vật ở giữa */
export function ListLoader({ rows = 6 }: { rows?: number }) {
  const reduce = useReduceMotion();
  const bones = Array.from({ length: rows }, (_, i) => <SkeletonRow key={i} />);
  return (
    <View>
      {reduce ? bones : <Pulse>{bones}</Pulse>}
      <View pointerEvents="none" style={{ position: "absolute", top: 56, left: 0, right: 0, alignItems: "center" }}>
        <MascotLoader style={{ backgroundColor: C.raised, borderRadius: 28, borderWidth: 1, borderColor: C.border, paddingHorizontal: 28, paddingTop: 18, paddingBottom: 14 }} />
      </View>
    </View>
  );
}
