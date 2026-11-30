import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from "expo-audio";
import { Stack, useFocusEffect } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, ActivityIndicator, AppState, FlatList, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from "react-native-youtube-iframe";
import { formatTime } from "@shared/subtitles";
import { Text } from "./Text";
import { ActionSheetModal, ErrorText, Label } from "./ui";
import {
  DUB_VOICES,
  fetchFittedDubCue,
  isDubVoiceId,
  setDubSourceLang,
  setDubVoice,
  type DubBgProgress,
  type DubCue,
  type DubVoiceId,
} from "@/lib/dub";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";
import { CONTENT_MAX, useLayout } from "@/lib/layout";
import { C, R, SEC, alpha } from "@/lib/theme";

const SPEEDS = [1, 1.15, 1.25, 1.35] as const;
const DUB_VOL_LEVELS = [100, 60, 0] as const;

/** Các mức âm lượng tiếng gốc trên Android (chỉnh được âm lượng thật). */
const ORIG_LEVELS = [0, 15, 30, 50, 100] as const;
/** iOS dự phòng (khi Web Audio không chạy): 0 = tắt, 25 = nhỏ qua AVAudioSession duckOthers (~20–25%), 100 = bật 100%. */
const ORIG_IOS_LEVELS = [0, 25, 100] as const;

/** Tiền tố trạng thái GainNode gửi về RN qua kênh `playbackRateChange` của react-native-youtube-iframe. */
const GAIN_MSG = "__dubGain:";
/**
 * iOS bỏ qua `video.volume` trong WKWebView. Thử chỉnh âm lượng tiếng gốc bằng Web Audio:
 * nối `<video>` trong iframe YouTube qua GainNode. Một số luồng (HLS) cho ra im lặng — khi đó
 * kết quả là "silent" và app chuyển về cách duckOthers. Lỗi này nhớ trong phiên chạy app.
 */
let iosWebAudioBroken = false;

const YT_DUB_SHIM = `
(function () {
  if (window.top !== window) return;
  window.__dubMuted = true;
  var FORWARD_GAIN = ${Platform.OS === "ios" ? "true" : "false"};
  function toFrame(v) {
    if (!FORWARD_GAIN) return;
    var f = document.querySelector("iframe");
    if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ __dubGain: v }), "*");
  }
  window.addEventListener("message", function (e) {
    if (typeof e.data !== "string") return;
    try {
      var m = JSON.parse(e.data);
      // iframe có thể nạp sau lệnh setVolume: gửi lại mức hiện tại khi iframe báo sẵn sàng
      if (m && m.__dubGainHello) {
        if (typeof window.__dubGain === "number") toFrame(window.__dubGain);
        return;
      }
      if (m && typeof m.__dubGainState === "string") {
        window.ReactNativeWebView.postMessage(JSON.stringify({ eventType: "playbackRateChange", data: "${GAIN_MSG}" + m.__dubGainState }));
        return;
      }
      if (!window.player || !m || !m.eventName) return;
      switch (m.eventName) {
        case "playVideo": player.playVideo(); break;
        case "pauseVideo": player.pauseVideo(); break;
        case "muteVideo": window.__dubMuted = true; player.mute(); break;
        case "unMuteVideo": window.__dubMuted = false; player.unMute(); break;
        case "setVolume":
          if (m.meta && typeof m.meta.volume === "number") {
            player.setVolume(m.meta.volume);
            window.__dubGain = m.meta.volume / 100;
            toFrame(window.__dubGain);
          }
          break;
      }
    } catch (_) {}
  });

  (function hookPlayer() {
    if (!window.player || typeof player.getPlayerState !== "function") return setTimeout(hookPlayer, 250);
    if (window.__dubMuted) { try { player.mute(); } catch (_) {} }
    player.addEventListener("onStateChange", function (e) {
      if (e.data !== 1) return;
      try {
        if (window.__dubMuted) player.mute();
        player.unloadModule("captions");
        player.unloadModule("cc");
      } catch (_) {}
    });
  })();
})();
(function () {
  if (window.top === window) return;
  if (!/(^|\\.)youtube(-nocookie)?\\.com$/.test(location.hostname)) return;
  if (window.__dubGainInit) return;
  window.__dubGainInit = true;
  var target = 1, ctx = null, gain = null, analyser = null, wired = null, state = "", heard = false, silentMs = 0;
  function report(s) {
    if (s === state) return;
    state = s;
    try { window.parent.postMessage(JSON.stringify({ __dubGainState: s }), "*"); } catch (_) {}
  }
  function wire() {
    var v = document.querySelector("video");
    if (!v) return;
    if (wired === v) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { report("unsupported"); return; }
    try {
      // YouTube đôi khi thay thẻ <video> (quảng cáo/đổi chất lượng): nối lại thẻ mới vào cùng AudioContext
      if (!ctx) ctx = new AC();
      heard = false;
      silentMs = 0;
      var src = ctx.createMediaElementSource(v);
      gain = ctx.createGain();
      gain.gain.value = target;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.connect(analyser);
      wired = v;
      v.addEventListener("play", function () { if (ctx.state !== "running") ctx.resume(); });
      if (!v.paused && ctx.state !== "running") ctx.resume();
      report("wired");
    } catch (e) {
      report("error");
    }
  }
  // Kiểm tra tín hiệu thật: ~5 giây phát có tiếng (không mute) mà toàn số 0 → WebKit trả im lặng
  var buf = new Float32Array(2048);
  setInterval(function () {
    if (target < 0.999 && !wired) wire();
    if (!wired || heard || !analyser) return;
    var v = wired;
    if (v.paused || v.muted || v.readyState < 3) return;
    if (ctx.state !== "running") { ctx.resume(); }
    analyser.getFloatTimeDomainData(buf);
    for (var i = 0; i < buf.length; i++) {
      if (Math.abs(buf[i]) > 1e-4) { heard = true; report("ok"); return; }
    }
    silentMs += 250;
    if (silentMs >= 5000) report("silent");
  }, 250);
  window.addEventListener("message", function (e) {
    if (typeof e.data !== "string" || e.data.indexOf("__dubGain") < 0) return;
    try {
      var m = JSON.parse(e.data);
      if (typeof m.__dubGain !== "number") return;
      target = Math.max(0, Math.min(1, m.__dubGain));
      if (gain) gain.gain.value = target;
      else if (target < 0.999) wire();
    } catch (_) {}
  });
  try { window.parent.postMessage(JSON.stringify({ __dubGainHello: 1 }), "*"); } catch (_) {}
})();
true;
`;

function Pill({
  icon,
  label,
  on = false,
  disabled = false,
  onPress,
}: {
  icon: SFSymbol;
  label: string;
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const sec = SEC.dub;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      style={({ pressed }) => ({
        height: 34,
        paddingHorizontal: 11,
        borderRadius: 17,
        borderWidth: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: on ? sec.secSoft : C.card2,
        borderColor: on ? sec.sec : C.border,
        opacity: disabled ? 0.45 : pressed ? 0.72 : 1,
      })}
    >
      <SymbolView name={icon} size={14} tintColor={on ? sec.secText : C.muted} weight="semibold" />
      <Text style={{ color: on ? sec.secText : C.text, fontSize: 13, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

export default function DubPlayer({
  videoId,
  title,
  sourceLang,
  cues,
  initialVoice = "piper:adam_bua",
  onVoiceChange,
  bgProgress = null,
  bgStatus = null,
  bgError = "",
  repairing = false,
  onRetryBg,
  onRetranslate,
  onRepair,
}: {
  videoId: string;
  title: string;
  sourceLang?: string;
  cues: DubCue[];
  initialVoice?: DubVoiceId;
  onVoiceChange?: (v: DubVoiceId) => void;
  bgProgress?: DubBgProgress | null;
  bgStatus?: "reconnecting" | "failed" | null;
  bgError?: string;
  repairing?: boolean;
  onRetryBg?: () => void;
  onRetranslate?: () => void;
  onRepair?: () => void;
}) {
  const { t } = useI18n();
  const { width, tablet, split } = useLayout();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const sec = SEC.dub;

  const ytRef = useRef<YoutubeIframeRef>(null);
  const listRef = useRef<FlatList<DubCue>>(null);
  const audioRef = useRef<AudioPlayer | null>(null);
  const lastSpokenIdxRef = useRef(-1);
  const prevCuesRef = useRef<DubCue[]>(cues);
  const lastYtTimeRef = useRef(0);
  const lastPollWallRef = useRef(0);
  const speakGenRef = useRef(0);
  const playingCueRef = useRef<{ cueIndex: number; voiceId: DubVoiceId; speed: number } | null>(null);
  const pausedCueRef = useRef<{ cueIndex: number; voiceId: DubVoiceId; speed: number } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [ytPlayNudge, setYtPlayNudge] = useState(false);
  const [ytReady, setYtReady] = useState(false);
  const ytReadyRef = useRef(false);
  const ytStateRef = useRef<string>("");
  const pendingSeekRef = useRef<{ targetSec: number; until: number } | null>(null);
  const warmGenRef = useRef(0);
  const mountedRef = useRef(true);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastNativePlayAtRef = useRef(0);
  const lastAutoResumeAtRef = useRef(0);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [warmingFirst, setWarmingFirst] = useState(false);
  const [voiceId, setVoiceId] = useState<DubVoiceId>(() => (isDubVoiceId(initialVoice) ? initialVoice : "piper:adam_bua"));
  const [speedIdx, setSpeedIdx] = useState(1); // mặc định 1.15x
  const [origVol, setOrigVol] = useState(() => (iosWebAudioBroken ? 25 : 50)); // mặc định tiếng gốc 50%
  const [webAudioBroken, setWebAudioBroken] = useState(iosWebAudioBroken);
  const [ytKey, setYtKey] = useState(0);
  const resumeAtRef = useRef<number | null>(null);
  const canGain = Platform.OS !== "ios" || !webAudioBroken;
  const iosDuck = Platform.OS === "ios" && webAudioBroken && origVol > 0 && origVol < 100;
  const iosDuckRef = useRef(false);
  const appliedDuckRef = useRef(false);
  const focusedRef = useRef(false);
  const [dubVol, setDubVol] = useState<number>(100);
  const [showOrig, setShowOrig] = useState(false);
  const [activeCueIdx, setActiveCueIdx] = useState(-1);
  const activeCueIdxRef = useRef(-1);
  const [engineErr, setEngineErr] = useState("");
  const [ytErr, setYtErr] = useState("");

  const speed = SPEEDS[speedIdx];
  const hasOrig = useMemo(() => cues.some((c) => Boolean(c.orig)), [cues]);
  const untranslatedCount = useMemo(() => cues.filter((c) => c.untranslated).length, [cues]);
  const activeCue = activeCueIdx >= 0 ? cues[activeCueIdx] : null;

  // Ngôn ngữ gốc video → server Piper đọc tên riêng / từ nước ngoài kiểu Đức hay Anh (đặt trước mọi lần tải audio)
  useEffect(() => {
    setDubSourceLang(sourceLang);
  }, [sourceLang]);

  const stateRef = useRef({ voiceId, speed, dubVol, cues, playing });
  useEffect(() => {
    stateRef.current = { voiceId, speed, dubVol, cues, playing };
    activeCueIdxRef.current = activeCueIdx;
  });

  // Remap các chỉ số đang phát/đã đọc theo `start_ms` khi danh sách `cues` co lại (do `done` bỏ câu [SKIP])
  useEffect(() => {
    const prev = prevCuesRef.current;
    prevCuesRef.current = cues;
    if (prev === cues || prev.length === cues.length) return;
    const remap = (idx: number) => {
      if (idx < 0 || idx >= prev.length) return idx;
      const targetMs = prev[idx].start_ms;
      const found = cues.findIndex((c) => c.start_ms === targetMs);
      if (found >= 0) return found;
      let fallback = -1;
      for (let i = 0; i < cues.length; i++) {
        if (cues[i].start_ms <= targetMs) fallback = i;
        else break;
      }
      return fallback;
    };
    lastSpokenIdxRef.current = remap(lastSpokenIdxRef.current);
    if (playingCueRef.current) playingCueRef.current.cueIndex = remap(playingCueRef.current.cueIndex);
    if (pausedCueRef.current) pausedCueRef.current.cueIndex = remap(pausedCueRef.current.cueIndex);
  }, [cues]);

  const ensureDubAudioSession = useCallback(async (duck = iosDuckRef.current) => {
    const nextMode = duck ? "duckOthers" : "mixWithOthers";
    const wasDucked = appliedDuckRef.current;
    const p = audioRef.current;
    const resumeCueAfterUnduck = wasDucked && !duck && Boolean(p?.playing);
    try {
      if (stateRef.current.playing) {
        lastNativePlayAtRef.current = Date.now();
      }
      // Trên iOS, để nhả trạng thái duckOthers về âm lượng 100% phải deactivate session (notifyOthersOnDeactivation) trước
      if (wasDucked && !duck) {
        if (resumeCueAfterUnduck) {
          try {
            p?.pause();
          } catch {}
        }
        await setIsAudioActiveAsync(false).catch(() => {});
      }
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        interruptionMode: nextMode,
      });
      appliedDuckRef.current = duck;
      await setIsAudioActiveAsync(true);
      if (resumeCueAfterUnduck && mountedRef.current && stateRef.current.playing) {
        try {
          p?.play();
        } catch {}
      }
    } catch {}
  }, []);

  useEffect(() => {
    iosDuckRef.current = iosDuck;
    if (!focusedRef.current || appliedDuckRef.current === iosDuck) return;
    void ensureDubAudioSession(iosDuck);
  }, [iosDuck, ensureDubAudioSession]);

  const nudgeYoutubePlay = useCallback(() => {
    clearTimeout(nudgeTimerRef.current);
    setYtPlayNudge(true);
    nudgeTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setYtPlayNudge(false);
    }, 60);
  }, []);

  const stopDub = useCallback(() => {
    speakGenRef.current += 1;
    clearTimeout(nudgeTimerRef.current);
    setYtPlayNudge(false);
    playingCueRef.current = null;
    pausedCueRef.current = null;
    try {
      audioRef.current?.pause();
    } catch { }
  }, []);

  const pauseDub = useCallback(() => {
    speakGenRef.current += 1;
    clearTimeout(nudgeTimerRef.current);
    setYtPlayNudge(false);
    const p = audioRef.current;
    if (p && playingCueRef.current && !pausedCueRef.current) {
      const hasRemaining = p.playing || (p.duration > 0 && p.currentTime < p.duration - 0.15);
      if (hasRemaining) {
        pausedCueRef.current = playingCueRef.current;
      }
    }
    try {
      p?.pause();
    } catch { }
  }, []);

  const resumeDub = useCallback(async () => {
    const p = audioRef.current;
    const paused = pausedCueRef.current;
    if (!p || !paused) return;
    pausedCueRef.current = null;

    const myGen = speakGenRef.current;
    const { voiceId: vId, speed: spd, cues: list } = stateRef.current;
    if (
      paused.cueIndex !== lastSpokenIdxRef.current ||
      paused.voiceId !== vId ||
      paused.speed !== spd ||
      (p.duration > 0 && p.currentTime >= p.duration - 0.15)
    ) {
      return;
    }

    const cue = list[paused.cueIndex];
    if (!cue || !ytRef.current || !ytReadyRef.current) return;
    try {
      const tSec = await Promise.race([
        ytRef.current.getCurrentTime(),
        new Promise<number>((_, rej) => setTimeout(() => rej(new Error("yt_timeout")), 500)),
      ]);
      if (!mountedRef.current || myGen !== speakGenRef.current || !stateRef.current.playing) return;
      const tMs = tSec * 1000;
      const nextStart = list[paused.cueIndex + 1]?.start_ms ?? cue.end_ms + 5000;
      if (tMs < cue.start_ms - 400 || tMs >= Math.min(nextStart - 60, cue.end_ms + 800)) return;
      const curVol = stateRef.current.dubVol;
      p.muted = curVol <= 0;
      p.volume = Math.max(0, Math.min(1, curVol / 100));
      p.play();
      for (let k = paused.cueIndex + 1; k <= Math.min(list.length - 1, paused.cueIndex + 4); k++) {
        void fetchFittedDubCue(list, k, vId, spd);
      }
    } catch { }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const p = createAudioPlayer(null, { keepAudioSessionActive: true });
    audioRef.current = p;

    return () => {
      mountedRef.current = false;
      warmGenRef.current += 1;
      clearTimeout(scrollTimerRef.current);
      clearTimeout(nudgeTimerRef.current);
      stopDub();
      try {
        p.remove();
      } catch { }
      audioRef.current = null;
      if (appliedDuckRef.current) {
        appliedDuckRef.current = false;
        void setIsAudioActiveAsync(false)
          .catch(() => {})
          .then(() =>
            setAudioModeAsync({
              playsInSilentMode: true,
              allowsRecording: false,
              interruptionMode: "mixWithOthers",
            }),
          )
          .catch(() => {});
      }
    };
  }, [stopDub]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") {
        void ensureDubAudioSession();
      } else if (stateRef.current.playing) {
        stateRef.current.playing = false;
        setPlaying(false);
        pauseDub();
      }
    });
    return () => sub.remove();
  }, [ensureDubAudioSession, pauseDub]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      void ensureDubAudioSession(iosDuckRef.current);
      return () => {
        focusedRef.current = false;
        stateRef.current.playing = false;
        setPlaying(false);
        pauseDub();
        if (appliedDuckRef.current) {
          appliedDuckRef.current = false;
          void setIsAudioActiveAsync(false)
            .catch(() => {})
            .then(() =>
              setAudioModeAsync({
                playsInSilentMode: true,
                allowsRecording: false,
                interruptionMode: "mixWithOthers",
              }),
            )
            .catch(() => {});
        }
      };
    }, [ensureDubAudioSession, pauseDub]),
  );

  useEffect(() => {
    const p = audioRef.current;
    if (p) {
      p.muted = dubVol <= 0;
      p.volume = Math.max(0, Math.min(1, dubVol / 100));
    }
  }, [dubVol]);

  // Prefetch trước từ vị trí hiện tại
  useEffect(() => {
    const startIdx = Math.max(0, activeCueIdxRef.current);
    const count = voiceId.startsWith("piper:") ? 2 : 3;
    for (let k = startIdx; k < Math.min(cues.length, startIdx + count); k++) {
      void fetchFittedDubCue(cues, k, voiceId, speed);
    }
  }, [cues, voiceId, speed]);

  useEffect(() => {
    if (activeCueIdx >= 0 && listRef.current) {
      try {
        listRef.current.scrollToIndex({ index: activeCueIdx, viewPosition: 0.25, animated: true });
      } catch { }
    }
  }, [activeCueIdx]);

  const speakCue = useCallback(async (cueIndex: number) => {
    const { voiceId: vId, speed: spd, cues: list } = stateRef.current;
    const cue = list[cueIndex];
    if (!cue || cue.pending || !cue.text.trim()) return;

    const myGen = ++speakGenRef.current;
    const rollbackIfStillCurrent = () => {
      if (lastSpokenIdxRef.current === cueIndex) {
        lastSpokenIdxRef.current = cueIndex - 1;
      }
    };

    const file = await fetchFittedDubCue(list, cueIndex, vId, spd, {
      urgent: true,
      onError: (msg) => setEngineErr(t("dub.ttsError", { msg })),
    });
    if (!file) {
      // Không rollback khi lỗi TTS để tránh vòng lặp retry 140ms
      return;
    }
    setEngineErr("");
    if (myGen !== speakGenRef.current || !stateRef.current.playing) {
      rollbackIfStillCurrent();
      return;
    }
    if (lastSpokenIdxRef.current !== cueIndex || stateRef.current.voiceId !== vId) return;

    const lookahead = vId.startsWith("piper:") ? 2 : 4;
    for (let k = cueIndex + 1; k <= Math.min(list.length - 1, cueIndex + lookahead); k++) {
      void fetchFittedDubCue(list, k, vId, spd);
    }

    const p = audioRef.current;
    if (!p) return;

    // Nếu câu trước vẫn còn đang đọc dở (≤ 2.2s), chờ nó kết thúc để tránh cắt ngang
    if (p.playing && p.duration > 0) {
      const remMs = (p.duration - p.currentTime) * 1000;
      if (remMs > 60 && remMs <= 2200) {
        await new Promise((r) => setTimeout(r, Math.min(remMs + 20, 2200)));
        if (myGen !== speakGenRef.current || !stateRef.current.playing) {
          rollbackIfStillCurrent();
          return;
        }
      }
    }

    try {
      if (myGen !== speakGenRef.current || !stateRef.current.playing) {
        rollbackIfStillCurrent();
        return;
      }
      if (lastSpokenIdxRef.current !== cueIndex || stateRef.current.voiceId !== vId) return;
      pausedCueRef.current = null;
      playingCueRef.current = { cueIndex, voiceId: vId, speed: spd };
      p.pause();
      p.replace({ uri: file.uri });
      const curVol = stateRef.current.dubVol;
      p.muted = curVol <= 0;
      p.volume = Math.max(0, Math.min(1, curVol / 100));
      const nextCue = list[cueIndex + 1];
      const slotSec = nextCue ? Math.max(0.5, (nextCue.start_ms - cue.start_ms) / 1000) : 0;
      const isPiper = vId.startsWith("piper:");
      const estAudioSec = isPiper ? Math.max(0, file.size - 44) / 44100 : file.size / 6000;
      const squeeze = slotSec > 0 && estAudioSec > slotSec ? Math.min(1.16, estAudioSec / slotSec) : 1;
      p.setPlaybackRate(squeeze, "high");
      lastNativePlayAtRef.current = Date.now();
      p.play();
    } catch { }
  }, [t]);

  useEffect(() => {
    if (!playing) {
      lastPollWallRef.current = 0;
      return;
    }
    lastPollWallRef.current = 0;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || !ytRef.current || !ytReadyRef.current || ytStateRef.current === PLAYER_STATES.BUFFERING) {
        if (ytStateRef.current === PLAYER_STATES.BUFFERING) lastPollWallRef.current = 0;
        return;
      }
      busy = true;
      try {
        const tSec = await Promise.race([
          ytRef.current.getCurrentTime(),
          new Promise<number>((_, rej) => setTimeout(() => rej(new Error("yt_timeout")), 1000)),
        ]);
        if (!Number.isFinite(tSec) || ytStateRef.current === PLAYER_STATES.BUFFERING) return;
        const ps = pendingSeekRef.current;
        if (ps) {
          if (Math.abs(tSec - ps.targetSec) <= 1.5 || Date.now() >= ps.until) {
            pendingSeekRef.current = null;
          } else {
            return;
          }
        }
        const nowWall = Date.now();
        const dtWall = lastPollWallRef.current > 0 ? Math.max(0, (nowWall - lastPollWallRef.current) / 1000) : 0;
        lastPollWallRef.current = nowWall;

        const tMs = tSec * 1000;
        const dtVideo = tSec - lastYtTimeRef.current;
        lastYtTimeRef.current = tSec;

        const seekedBack = dtVideo < -0.5;
        const seekedForward = dtVideo > Math.max(1.5, dtWall * 1.5 + 1.2);
        const jumped = seekedBack || seekedForward;

        if (seekedBack) {
          stopDub();
          lastSpokenIdxRef.current = -1;
        } else if (seekedForward) {
          stopDub();
        }

        const list = stateRef.current.cues;
        let curIdx = -1;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const nextStart = list[i + 1]?.start_ms ?? c.end_ms + 5000;
          if (tMs >= c.start_ms - 140 && tMs < Math.min(nextStart - 60, c.end_ms + 800)) {
            curIdx = i;
            break;
          }
        }

        if (!seekedBack && curIdx !== -1 && curIdx < lastSpokenIdxRef.current) {
          curIdx = lastSpokenIdxRef.current;
        }

        setActiveCueIdx((prev) => (prev === curIdx ? prev : curIdx));

        if (curIdx !== -1 && curIdx > lastSpokenIdxRef.current) {
          const curCue = list[curIdx];
          if (!curCue.pending && curCue.text.trim()) {
            const lateMs = tMs - curCue.start_ms;
            const remainingMs = curCue.end_ms - tMs;
            if (!jumped || lateMs < 2500 || remainingMs > 1200) {
              lastSpokenIdxRef.current = curIdx;
              void speakCue(curIdx);
            } else {
              lastSpokenIdxRef.current = curIdx;
            }
          }
        }
      } catch {
      } finally {
        busy = false;
      }
    }, 140);

    return () => clearInterval(timer);
  }, [playing, speakCue, stopDub]);

  const togglePlay = async () => {
    if (ytErr || !ytReadyRef.current) return;
    haptic.tap();
    if (playing) {
      warmGenRef.current += 1;
      stateRef.current.playing = false;
      setPlaying(false);
      pauseDub();
      return;
    }
    const myWarmGen = ++warmGenRef.current;
    await ensureDubAudioSession();
    if (!mountedRef.current || myWarmGen !== warmGenRef.current || ytErr) return;
    // Tải trước câu sắp đọc để video & giọng Việt bắt đầu khớp nhau
    const targetIdx = activeCueIdx >= 0 ? activeCueIdx : cues.findIndex((c) => !c.pending && c.text.trim());
    if (targetIdx >= 0 && lastSpokenIdxRef.current < targetIdx) {
      setWarmingFirst(true);
      let warmTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          fetchFittedDubCue(cues, targetIdx, voiceId, speed, { urgent: true }),
          new Promise<void>((r) => {
            warmTimer = setTimeout(r, 2500);
          }),
        ]);
      } finally {
        clearTimeout(warmTimer);
        if (mountedRef.current) setWarmingFirst(false);
      }
    }
    if (!mountedRef.current || myWarmGen !== warmGenRef.current || ytErr) return;
    stateRef.current.playing = true;
    setPlaying(true);
  };

  const restart = () => {
    if (ytErr || !ytReadyRef.current) return;
    haptic.tap();
    warmGenRef.current += 1;
    void ensureDubAudioSession();
    stopDub();
    lastSpokenIdxRef.current = -1;
    lastYtTimeRef.current = 0;
    lastPollWallRef.current = 0;
    pendingSeekRef.current = { targetSec: 0, until: Date.now() + 1500 };
    setActiveCueIdx(-1);
    ytRef.current?.seekTo(0, true);
    stateRef.current.playing = true;
    setPlaying(true);
  };

  const seekToCue = (index: number) => {
    if (ytErr || !ytReadyRef.current) return;
    const cue = cues[index];
    if (!cue) return;
    haptic.tap();
    warmGenRef.current += 1;
    void ensureDubAudioSession();
    stopDub();
    lastSpokenIdxRef.current = -1;
    const targetSec = cue.start_ms / 1000;
    lastYtTimeRef.current = targetSec;
    lastPollWallRef.current = 0;
    // eslint-disable-next-line react-hooks/purity -- chỉ chạy khi người dùng bấm chọn câu, không phải lúc render
    pendingSeekRef.current = { targetSec, until: Date.now() + 1500 };
    setActiveCueIdx(index);
    ytRef.current?.seekTo(targetSec, true);
    stateRef.current.playing = true;
    setPlaying(true);
  };

  const applyVoice = (next: DubVoiceId) => {
    if (next === voiceId) return;
    stopDub();
    lastSpokenIdxRef.current = -1;
    setVoiceId(next);
    setDubVoice(next);
    onVoiceChange?.(next);
  };

  const pickVoice = () => {
    if (Platform.OS === "ios") {
      const labels = DUB_VOICES.map((v) => t(v.shortKey));
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: t("dub.voicePick"),
          options: [...labels, t("cancel")],
          cancelButtonIndex: labels.length,
        },
        (idx) => {
          if (idx >= 0 && idx < DUB_VOICES.length) applyVoice(DUB_VOICES[idx].id);
        },
      );
      return;
    }
    setVoiceMenuOpen(true);
  };

  // Kết quả thử GainNode từ iframe YouTube (chỉ iOS). Câm/lỗi → về cách duckOthers và nạp lại player,
  // vì <video> đã nối vào Web Audio thì không gỡ ra được nữa.
  const onGainState = (s: string) => {
    if (__DEV__) console.log("[dub] webaudio gain:", s);
    if (Platform.OS !== "ios" || iosWebAudioBroken) return;
    if (s !== "silent" && s !== "error" && s !== "unsupported") return;
    iosWebAudioBroken = true;
    setWebAudioBroken(true);
    setOrigVol((v) => (v <= 0 ? 0 : v >= 100 ? 100 : 25));
    resumeAtRef.current = lastYtTimeRef.current;
    stopDub();
    lastSpokenIdxRef.current = -1;
    ytReadyRef.current = false;
    setYtReady(false);
    setYtKey((k) => k + 1);
  };

  const cycleOrigVol = () => {
    const levels: readonly number[] = canGain ? ORIG_LEVELS : ORIG_IOS_LEVELS;
    setOrigVol((v) => levels.find((l) => l > v) ?? 0);
  };

  const cycleDubVol = () => {
    setDubVol((v) => {
      const idx = DUB_VOL_LEVELS.indexOf(v as 100 | 60 | 0);
      return DUB_VOL_LEVELS[(idx + 1) % DUB_VOL_LEVELS.length];
    });
  };

  const cycleSpeed = () => {
    stopDub();
    lastSpokenIdxRef.current = -1;
    setSpeedIdx((i) => (i + 1) % SPEEDS.length);
  };

  const shareLink = () => {
    void Share.share({
      title,
      url: `https://hallovn.de/thuyet-minh?v=${videoId}`,
      message: `${title}\nhttps://hallovn.de/thuyet-minh?v=${videoId}`,
    }).catch(() => { });
  };

  const onYtError = (codeStr: string) => {
    const code = codeStr ? Number(codeStr) : NaN;
    warmGenRef.current += 1;
    stopDub();
    stateRef.current.playing = false;
    setPlaying(false);
    if (codeStr === "embed_not_allowed" || code === 101 || code === 150) {
      setYtErr(t("dub.ytBlocked", { code: Number.isFinite(code) ? code : 150 }));
    } else if (codeStr === "video_not_found" || code === 100) {
      setYtErr(t("dub.ytNotFound"));
    } else if (codeStr === "invalid_parameter" || code === 2) {
      setYtErr(t("dub.ytInvalid"));
    } else if (codeStr === "HTML5_error" || code === 5) {
      setYtErr(t("dub.ytHtml5"));
    } else {
      setYtErr(t("dub.ytGeneric", { code: Number.isFinite(code) ? code : codeStr || "?" }));
    }
  };

  const videoWidth = split ? Math.min(Math.floor(width * 0.48), 540) : Math.min(width, CONTENT_MAX);
  const voiceObj = DUB_VOICES.find((v) => v.id === voiceId) ?? DUB_VOICES[0];
  const voiceLabel = t(voiceObj.shortKey);
  const origLabel =
    origVol <= 0
      ? t("dub.origOff")
      : origVol >= 100
        ? t("dub.origOn")
        : canGain
          ? t("dub.origPct", { n: origVol })
          : t("dub.origLow");
  const dubLabel = dubVol <= 0 ? t("dub.dubMuted") : dubVol < 100 ? t("dub.dubVol", { n: dubVol }) : t("dub.dubOn");

  const showBgFailedInProgress = !!(bgProgress && bgProgress.done < bgProgress.total && bgStatus === "failed");

  const videoPane = (
    <ScrollView
      bounces={false}
      scrollEnabled={split}
      style={{ width: split ? videoWidth : "100%", flexGrow: 0, backgroundColor: C.background }}
      contentContainerStyle={{ alignItems: "center", paddingBottom: split ? insets.bottom + 12 : 0 }}
    >
      <View style={{ width: videoWidth, height: Math.round((videoWidth * 9) / 16), backgroundColor: "#000" }}>
        <YoutubePlayer
          key={ytKey}
          ref={ytRef}
          height={Math.round((videoWidth * 9) / 16)}
          width={videoWidth}
          videoId={videoId}
          play={playing && !ytPlayNudge}
          mute={origVol <= 0}
          volume={canGain ? (origVol > 0 ? origVol : 100) : 100}
          initialPlayerParams={{
            rel: false,
            controls: true,
            modestbranding: true,
            iv_load_policy: 3,
            showClosedCaptions: false,
            preventFullScreen: true,
          }}
          webViewProps={{
            injectedJavaScript: YT_DUB_SHIM,
            // iOS: chèn cả vào iframe YouTube để thử GainNode; khi đã hỏng thì chỉ chèn khung chính
            injectedJavaScriptForMainFrameOnly: Platform.OS !== "ios" || webAudioBroken,
            allowsInlineMediaPlayback: true,
            mediaPlaybackRequiresUserAction: false,
          }}
          onReady={() => {
            ytReadyRef.current = true;
            setYtReady(true);
            const resumeAt = resumeAtRef.current;
            if (resumeAt != null) {
              resumeAtRef.current = null;
              lastYtTimeRef.current = resumeAt;
              lastPollWallRef.current = 0;
              pendingSeekRef.current = { targetSec: resumeAt, until: Date.now() + 1500 };
              ytRef.current?.seekTo(resumeAt, true);
            }
          }}
          onPlaybackRateChange={(r: unknown) => {
            if (typeof r === "string" && r.startsWith(GAIN_MSG)) onGainState(r.slice(GAIN_MSG.length));
          }}
          onError={onYtError}
          onChangeState={(s: string) => {
            ytStateRef.current = s;
            if (s === PLAYER_STATES.PLAYING) {
              stateRef.current.playing = true;
              setPlaying(true);
              if (Platform.OS === "ios" && iosDuckRef.current) {
                lastNativePlayAtRef.current = Date.now();
                void setIsAudioActiveAsync(true).catch(() => {});
              }
              void resumeDub();
            } else if (s === PLAYER_STATES.BUFFERING) {
              pauseDub();
            } else if (s === PLAYER_STATES.PAUSED) {
              const now = Date.now();
              if (
                Platform.OS === "ios" &&
                stateRef.current.playing &&
                AppState.currentState === "active" &&
                now - lastNativePlayAtRef.current < 650 &&
                now - lastAutoResumeAtRef.current > 2500
              ) {
                lastAutoResumeAtRef.current = now;
                nudgeYoutubePlay();
                return;
              }
              stateRef.current.playing = false;
              setPlaying(false);
              pauseDub();
            } else if (s === PLAYER_STATES.ENDED) {
              stateRef.current.playing = false;
              setPlaying(false);
              stopDub();
              lastSpokenIdxRef.current = -1;
              setActiveCueIdx(-1);
            }
          }}
        />
      </View>

      {!!ytErr && (
        <View style={{ width: "100%", maxWidth: CONTENT_MAX, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.redSoft, borderBottomWidth: 1, borderBottomColor: C.border }}>
          <ErrorText>{ytErr}</ErrorText>
        </View>
      )}

      {!!engineErr && (
        <View style={{ width: "100%", maxWidth: CONTENT_MAX, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.redSoft, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <ErrorText>{engineErr}</ErrorText>
          </View>
          <Pressable
            onPress={() => {
              setEngineErr("");
              if (activeCueIdx >= 0) {
                lastSpokenIdxRef.current = activeCueIdx;
                stateRef.current.playing = true;
                setPlaying(true);
                if (ytStateRef.current !== PLAYER_STATES.PLAYING) nudgeYoutubePlay();
                void speakCue(activeCueIdx);
              }
            }}
            style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: C.red }}
          >
            <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{t("retry")}</Text>
          </Pressable>
        </View>
      )}

      {!!bgError && !showBgFailedInProgress && (
        <View style={{ width: "100%", maxWidth: CONTENT_MAX, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.redSoft, borderBottomWidth: 1, borderBottomColor: C.border, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <ErrorText>{bgError}</ErrorText>
          </View>
          {onRetryBg && (
            <Pressable
              onPress={() => {
                haptic.tap();
                onRetryBg();
              }}
              style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: C.red }}
            >
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{t("retry")}</Text>
            </Pressable>
          )}
        </View>
      )}

      {untranslatedCount > 0 && onRepair && !repairing && (!bgProgress || bgProgress.done >= bgProgress.total) && (
        <Pressable
          onPress={() => {
            haptic.tap();
            stopDub();
            stateRef.current.playing = false;
            setPlaying(false);
            onRepair();
          }}
          style={{
            width: "100%",
            maxWidth: CONTENT_MAX,
            paddingHorizontal: 14,
            paddingVertical: 8,
            backgroundColor: C.goldSoft,
            borderBottomWidth: 1,
            borderBottomColor: C.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <Text style={{ color: C.amber, fontSize: 12, fontWeight: "700", flex: 1 }}>
            {t("dub.repairBanner", { n: untranslatedCount })}
          </Text>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: C.gold }}>
            <Text style={{ color: C.onAmber, fontSize: 12, fontWeight: "800" }}>{t("dub.repairBtn")}</Text>
          </View>
        </Pressable>
      )}

      {repairing && !bgProgress && !bgError && (
        <View
          style={{
            width: "100%",
            maxWidth: CONTENT_MAX,
            paddingHorizontal: 14,
            paddingVertical: 8,
            backgroundColor: sec.secSoft,
            borderBottomWidth: 1,
            borderBottomColor: C.border,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <ActivityIndicator size="small" color={sec.secText} />
          <Text style={{ color: C.text, fontSize: 12, fontWeight: "600", flex: 1 }}>{t("dub.repairing")}</Text>
        </View>
      )}

      {bgProgress && bgProgress.done < bgProgress.total && (
        <View
          style={{
            width: "100%",
            maxWidth: CONTENT_MAX,
            paddingHorizontal: 14,
            paddingVertical: 8,
            backgroundColor: sec.secSoft,
            borderBottomWidth: 1,
            borderBottomColor: C.border,
            gap: 5,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
              {bgStatus === "failed" ? (
                <SymbolView name="wifi.exclamationmark" size={14} tintColor={C.muted} weight="semibold" />
              ) : (
                <ActivityIndicator size="small" color={sec.secText} />
              )}
              <Text style={{ color: C.text, fontSize: 12, fontWeight: "600", flex: 1 }} numberOfLines={1}>
                {bgStatus === "failed"
                  ? bgError || t("dub.bgFailed")
                  : bgStatus === "reconnecting"
                    ? t("dub.reconnecting")
                    : t("dub.bgTranslating", { d: bgProgress.done, n: bgProgress.total })}
              </Text>
            </View>
            {bgStatus === "failed" && onRetryBg ? (
              <Pressable
                onPress={() => {
                  haptic.tap();
                  onRetryBg();
                }}
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => ({
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: sec.sec,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ color: sec.onSec, fontSize: 12, fontWeight: "800" }}>{t("retry")}</Text>
              </Pressable>
            ) : (
              <Text style={{ color: sec.secText, fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                {bgProgress.pct}%
              </Text>
            )}
          </View>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: alpha(sec.sec, 0.2), overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${bgProgress.pct}%`, backgroundColor: sec.sec }} />
          </View>
        </View>
      )}

      {/* Khung phụ đề tiếng Việt hiện tại */}
      <View
        style={{
          width: "100%",
          maxWidth: CONTENT_MAX,
          minHeight: 68,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: C.card,
          borderBottomWidth: 1,
          borderBottomColor: C.border,
          justifyContent: "center",
          alignItems: "center",
          gap: 4,
        }}
      >
        {activeCue ? (
          <>
            {activeCue.untranslated ? (
              <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21, fontStyle: "italic", textAlign: "center" }}>
                {activeCue.orig} ({t("dub.untranslated")})
              </Text>
            ) : (
              <Text style={{ color: C.text, fontSize: 16, lineHeight: 22, fontWeight: "700", textAlign: "center" }}>
                {activeCue.pending ? t("dub.translatingCue") : activeCue.text}
              </Text>
            )}
            {showOrig && !!activeCue.orig && !activeCue.untranslated && (
              <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18, textAlign: "center" }}>
                {activeCue.orig}
              </Text>
            )}
          </>
        ) : (
          <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18, textAlign: "center" }}>
            {t("dub.tapPlay")}
          </Text>
        )}
      </View>

      {/* Thanh điều khiển ngang */}
      <View style={{ width: "100%", maxWidth: CONTENT_MAX, borderBottomWidth: 1, borderBottomColor: C.border }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: "center" }}
        >
          <Pressable
            onPress={() => void togglePlay()}
            disabled={!ytReady || !!ytErr || warmingFirst}
            accessibilityRole="button"
            style={({ pressed }) => ({
              height: 36,
              paddingHorizontal: 14,
              borderRadius: 18,
              backgroundColor: !ytReady || ytErr ? C.card2 : sec.sec,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              opacity: !ytReady && !ytErr ? 0.65 : pressed ? 0.85 : 1,
            })}
          >
            {warmingFirst || (!ytReady && !ytErr) ? (
              <ActivityIndicator size="small" color={ytReady ? sec.onSec : C.muted} />
            ) : (
              <SymbolView name={playing ? "pause.fill" : "play.fill"} size={14} tintColor={ytErr ? C.muted : sec.onSec} weight="bold" />
            )}
            <Text style={{ color: !ytReady || ytErr ? C.muted : sec.onSec, fontSize: 14, fontWeight: "800" }}>
              {playing ? t("dub.pause") : t("dub.play")}
            </Text>
          </Pressable>

          <Pressable
            onPress={restart}
            disabled={!ytReady || !!ytErr}
            accessibilityRole="button"
            accessibilityLabel={t("player.restart")}
            style={({ pressed }) => ({
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: C.card2,
              borderWidth: 1,
              borderColor: C.border,
              alignItems: "center",
              justifyContent: "center",
              opacity: !ytReady || ytErr ? 0.45 : pressed ? 0.72 : 1,
            })}
          >
            <SymbolView name="gobackward" size={15} tintColor={C.text} weight="semibold" />
          </Pressable>

          <Pill icon="waveform" label={voiceLabel} on onPress={pickVoice} />
          <Pill icon="gauge.with.dots.needle.67percent" label={`${speed.toFixed(2).replace(/\.00$/, "")}×`} onPress={cycleSpeed} />
          <Pill
            icon={origVol <= 0 ? "speaker.slash" : origVol < 50 ? "speaker.wave.1" : "speaker.wave.2"}
            label={origLabel}
            on={origVol > 0}
            onPress={cycleOrigVol}
          />
          <Pill
            icon={dubVol <= 0 ? "speaker.slash.fill" : dubVol < 100 ? "speaker.wave.2.fill" : "speaker.wave.3.fill"}
            label={dubLabel}
            on={dubVol > 0}
            onPress={cycleDubVol}
          />
          {hasOrig && (
            <Pill icon="captions.bubble" label={t("dub.bilingual")} on={showOrig} onPress={() => setShowOrig((v) => !v)} />
          )}
          {onRetranslate && (
            <Pill
              icon="arrow.clockwise"
              label={t("dub.retranslate")}
              disabled={repairing || !!(bgProgress && bgProgress.done < bgProgress.total)}
              onPress={() => {
                stopDub();
                stateRef.current.playing = false;
                setPlaying(false);
                onRetranslate();
              }}
            />
          )}
        </ScrollView>
      </View>
    </ScrollView>
  );

  const scriptList = (
    <FlatList
      ref={listRef}
      data={cues}
      keyExtractor={(item, idx) => `${item.start_ms}-${idx}`}
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingHorizontal: tablet ? 20 : 14,
        paddingTop: 12,
        paddingBottom: insets.bottom + 24,
        gap: 6,
      }}
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        try {
          listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
        } catch { }
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = setTimeout(() => {
          try {
            listRef.current?.scrollToIndex({ index, viewPosition: 0.25, animated: true });
          } catch { }
        }, 100);
      }}
      ListHeaderComponent={
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <Label>{t("dub.transcript")}</Label>
          <Text style={{ color: C.muted, fontSize: 12, fontWeight: "600" }}>
            {t("sentences", { n: cues.length })}
            {sourceLang && sourceLang !== "auto" && !sourceLang.startsWith("vi") ? ` · ${sourceLang.toUpperCase()}` : ""}
          </Text>
        </View>
      }
      renderItem={({ item, index }) => {
        const active = index === activeCueIdx;
        return (
          <Pressable
            onPress={() => seekToCue(index)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: R.md,
              backgroundColor: active ? sec.secSoft : pressed ? C.card2 : C.card,
              borderWidth: 1,
              borderColor: active ? sec.sec : C.line,
            })}
          >
            <Text
              style={{
                color: active ? sec.secText : C.muted,
                fontSize: 12,
                fontWeight: "700",
                fontVariant: ["tabular-nums"],
                marginTop: 2,
                minWidth: 38,
              }}
            >
              {formatTime(item.start_ms / 1000)}
            </Text>
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  color: item.pending || item.untranslated ? C.muted : C.text,
                  fontSize: 15,
                  lineHeight: 21,
                  fontWeight: active ? "700" : "500",
                  fontStyle: item.pending || item.untranslated ? "italic" : "normal",
                }}
              >
                {item.pending
                  ? t("dub.translatingCue")
                  : item.untranslated
                    ? `${item.orig ?? ""} (${t("dub.untranslated")})`
                    : item.text}
              </Text>
              {showOrig && !!item.orig && !item.untranslated && (
                <Text style={{ color: C.muted, fontSize: 13, lineHeight: 18 }}>{item.orig}</Text>
              )}
            </View>
          </Pressable>
        );
      }}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.background, paddingTop: headerHeight }}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <Pressable onPress={shareLink} hitSlop={8} style={{ padding: 6 }}>
              <SymbolView name="square.and.arrow.up" size={20} tintColor={C.link} weight="semibold" />
            </Pressable>
          ),
        }}
      />
      <View style={{ flex: 1, flexDirection: split ? "row" : "column" }}>
        <View style={split ? { borderRightWidth: 1, borderRightColor: C.border } : undefined}>{videoPane}</View>
        {scriptList}
      </View>
      <ActionSheetModal
        visible={voiceMenuOpen}
        title={t("dub.voicePick")}
        onClose={() => setVoiceMenuOpen(false)}
        options={DUB_VOICES.map((v) => ({
          label: t(v.shortKey),
          checked: v.id === voiceId,
          onPress: () => applyVoice(v.id),
        }))}
      />
    </View>
  );
}
