import { SymbolView, type SFSymbol } from "expo-symbols";
import { Fragment } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { SPEAK_PASS_SCORE, speechPassed, type SpeechCheck } from "@/lib/speech-check";
import { C } from "@/lib/theme";
import { Text } from "./Text";

/** Linh kiện của màn Shadowing, dùng chung cho Player và màn Tra câu */

export const cleanWord = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Chạy trong trang YouTube: trang của thư viện bỏ lỡ lệnh gửi qua postMessage → tự nhận lệnh phát / dừng / tiếng / tốc độ; tắt phụ đề của YouTube */
export const YT_COMMAND_SHIM = `
window.addEventListener("message", function (e) {
  try {
    var m = JSON.parse(e.data);
    if (!window.player || !m || !m.eventName) return;
    switch (m.eventName) {
      case "playVideo": player.playVideo(); break;
      case "pauseVideo": player.pauseVideo(); break;
      case "muteVideo": player.mute(); break;
      case "unMuteVideo": player.unMute(); break;
      case "setPlaybackRate": player.setPlaybackRate(m.meta.playbackRate); break;
    }
  } catch (_) {}
});
(function hideCaptions() {
  if (!window.player || typeof player.getPlayerState !== "function") return setTimeout(hideCaptions, 300);
  player.addEventListener("onStateChange", function (e) {
    if (e.data !== 1) return;
    try {
      player.unloadModule("captions");
      player.unloadModule("cc");
    } catch (_) {}
  });
})();
true;
`;

/** Bản ghi ngắn hơn mức này (lỡ tay bấm) thì không gửi đi chấm */
export const SPEECH_CHECK_MIN_MS = 800;

export type SpeechState = { loading: true } | { result: SpeechCheck } | { error: string };

export function NavButton({ icon, onPress, disabled, label, size }: { icon: SFSymbol; onPress: () => void; disabled?: boolean; label: string; size: number }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={6}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: C.raised, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}
    >
      <SymbolView name={icon} size={Math.round(size * 0.38)} tintColor={C.text} weight="semibold" />
    </Pressable>
  );
}

/** Nút bật / tắt chỉ có biểu tượng (thanh công cụ Shadowing): tắt = biểu tượng mờ, bật = nền xanh nhạt + biểu tượng xanh */
export function ToolIcon({ icon, iconOn, on, onPress, hint, badge }: { icon: SFSymbol; iconOn?: SFSymbol; on: boolean; onPress: () => void; hint: string; badge?: string }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="switch"
      accessibilityLabel={hint}
      accessibilityState={{ checked: on }}
      style={({ pressed }) => ({
        height: 36,
        minWidth: 36,
        paddingHorizontal: badge ? 10 : 0,
        gap: 4,
        borderRadius: 18,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: on ? C.accentSoft : "transparent",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <SymbolView name={on && iconOn ? iconOn : icon} size={17} tintColor={on ? C.accentText : C.muted} weight="semibold" />
      {!!badge && (
        <Text maxFontSizeMultiplier={1.2} style={{ color: C.accentText, fontSize: 12.5, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
          {badge}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * Dưới câu Shadowing vừa ghi: % nói đúng, câu gốc tô xanh (đúng) / đỏ gạch chân (sai, thiếu), và câu máy nghe được.
 */
export function SpeechResult({
  check,
  fs,
  hidden,
}: {
  check: SpeechState;
  fs: (n: number) => number;
  hidden: boolean;
}) {
  const { t } = useI18n();
  if ("loading" in check)
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 4 }}>
        <ActivityIndicator size="small" color={C.muted} />
        <Text style={{ color: C.muted, fontSize: fs(13) }}>{t("player.speechChecking")}</Text>
      </View>
    );
  if ("error" in check) return <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18), paddingTop: 4 }}>⚠ {check.error}</Text>;
  const { score, words, heard } = check.result;
  const passed = speechPassed(check.result);
  const tone = passed && score >= 90 ? C.okText : score >= 60 ? C.amber : C.redText;
  const wrong = words.filter((w) => !w.ok).length;
  return (
    <View style={{ gap: 6, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <SymbolView name="waveform" size={14} tintColor={tone} />
        <Text style={{ color: tone, fontSize: fs(15), fontWeight: "800", fontVariant: ["tabular-nums"] }}>{score}%</Text>
        <Text style={{ color: C.muted, fontSize: fs(13) }}>
          {!heard ? t("player.speechNothing") : wrong ? t("player.speechWrong", { n: wrong }) : t("player.speechPerfect")}
        </Text>
      </View>
      {!!heard && !passed && score >= SPEAK_PASS_SCORE && (
        <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>{t("player.speechNegation")}</Text>
      )}
      {!hidden && !!heard && wrong > 0 && (
        <Text style={{ fontSize: fs(15), lineHeight: fs(22) }} accessibilityLabel={t("player.speechA11yWords", { n: wrong })}>
          {words.map((w, k) => (
            <Fragment key={k}>
              <Text style={w.ok ? { color: C.okText } : { color: C.redText, fontWeight: "700", textDecorationLine: "underline" }}>{w.word}</Text>
              {k < words.length - 1 && " "}
            </Fragment>
          ))}
        </Text>
      )}
      {!!heard && (
        <Text style={{ color: C.muted, fontSize: fs(13), lineHeight: fs(18) }}>
          {t("player.speechHeard")} <Text style={{ color: C.text, fontStyle: "italic" }}>“{heard}”</Text>
        </Text>
      )}
    </View>
  );
}
