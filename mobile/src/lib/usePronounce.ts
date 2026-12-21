import { setAudioModeAsync } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";
import { micDenied } from "./dialogs";
import { haptic } from "./haptics";
import { stopSpeaking } from "./speak";
import { ExpoSpeechRecognitionModule, hasSpeechRecognition, useSpeechRecognitionEvent } from "./speech-recognition";
import { judgeWord, saidWord, type Verdict } from "./word-check";

export type PronounceResult = { verdict: Verdict; heard: string } | { verdict: "none" | "error" | "unavailable" };
type Phase = "idle" | "starting" | "listening" | "checking";

/** Chưa nói gì / đã nói xong chừng này thì tự dừng thu */
const NO_SPEECH_MS = 6000;
const PAUSE_MS = 1300;
/** Bấm dừng mà máy không trả lời → tự chốt */
const STOP_TIMEOUT_MS = 4000;
const CANCEL_TIMEOUT_MS = 500;

const playbackMode = () =>
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});

/**
 * Đọc thử một từ vào micro → máy nhận dạng tiếng Đức rồi chấm (word-check.ts).
 * Không gợi ý trước từ cần nói cho bộ nhận dạng, kẻo nói sai nó vẫn đoán thành đúng.
 * Không lưu bản ghi. `word` đổi / null (đóng bảng) → huỷ lượt đang thu.
 */
export function usePronounce(word: string | null) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<PronounceResult | null>(null);
  const [live, setLive] = useState(""); // chữ máy nghe được tới lúc này, hiện ngay khi đang nói
  const [level] = useState(() => new Animated.Value(0));
  const [prevWord, setPrevWord] = useState(word);
  if (word !== prevWord) {
    setPrevWord(word);
    setPhase("idle");
    setResult(null);
    setLive("");
  }

  const on = useRef(false); // đang có lượt thu của bảng này (màn học cũng dùng chung bộ nhận dạng)
  const run = useRef(0); // tăng khi huỷ → lượt đang xin quyền / khởi động thì bỏ
  const target = useRef("");
  const settled = useRef(""); // các đoạn đã chốt (isFinal)
  const heard = useRef<string[]>([]);
  const failed = useRef<"error" | "unavailable" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onCancelled = useRef<(() => void) | undefined>(undefined);

  const after = (ms: number, fn: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };

  const finish = () => {
    if (!on.current) return;
    on.current = false;
    clearTimeout(timer.current);
    level.setValue(0);
    setPhase("idle");
    const said = heard.current.filter((h) => h.trim());
    if (said.length) {
      const verdict = judgeWord(target.current, said);
      setResult({ verdict, heard: said[0] });
      // Trả phiên âm thanh về chế độ phát trước: iOS chặn rung khi micro còn mở
      void playbackMode().then(() => (verdict === "right" ? haptic.success() : verdict === "near" ? haptic.warn() : haptic.error()));
    } else {
      setResult({ verdict: failed.current ?? "none" });
      void playbackMode();
    }
  };

  const stop = () => {
    if (!on.current) return;
    setPhase("checking");
    level.setValue(0);
    after(STOP_TIMEOUT_MS, () => {
      finish();
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {}
    });
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      finish();
    }
  };

  /** Bỏ lượt đang thu, không chấm; xong thì micro đã nhả, phát tiếng được ngay */
  const cancel = async () => {
    run.current++;
    setPhase("idle");
    if (!on.current) return;
    on.current = false;
    clearTimeout(timer.current);
    level.setValue(0);
    await new Promise<void>((resolve) => {
      const giveUp = setTimeout(resolve, CANCEL_TIMEOUT_MS);
      onCancelled.current = () => {
        clearTimeout(giveUp);
        resolve();
      };
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        onCancelled.current();
      }
    });
    onCancelled.current = undefined;
    await playbackMode();
  };

  const start = async () => {
    if (!word || phase !== "idle" || on.current) return;
    const my = ++run.current;
    setResult(null);
    setLive("");
    setPhase("starting");
    await stopSpeaking();
    try {
      if (my !== run.current) return;
      if (!hasSpeechRecognition) {
        setPhase("idle");
        return setResult({ verdict: "unavailable" });
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (my !== run.current) return;
      if (!perm.granted) {
        setPhase("idle");
        return micDenied();
      }
      target.current = word;
      settled.current = "";
      heard.current = [];
      failed.current = null;
      on.current = true;
      after(NO_SPEECH_MS, stop);
      ExpoSpeechRecognitionModule.start({
        lang: "de-DE",
        interimResults: true,
        continuous: true,
        maxAlternatives: 5,
        addsPunctuation: false,
        iosTaskHint: "search",
        iosCategory: { category: "playAndRecord", categoryOptions: ["defaultToSpeaker", "allowBluetooth"], mode: "default" },
        androidAudioFocus: true,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      });
    } catch {
      if (my !== run.current) return;
      on.current = false;
      clearTimeout(timer.current);
      setPhase("idle");
      setResult({ verdict: "error" });
      void playbackMode();
    }
  };

  useSpeechRecognitionEvent("start", () => {
    if (!on.current) return;
    setPhase("listening");
    after(NO_SPEECH_MS, stop);
  });
  useSpeechRecognitionEvent("result", (e) => {
    if (!on.current) return;
    if (heard.current.length && saidWord(target.current, heard.current[0])) return; // đã nghe đúng, bản chốt sau có sửa cũng thôi
    // iOS có thể gửi lại nguyên đoạn vừa chốt → không nối thành "halten halten"
    if (settled.current && e.results[0]?.transcript.trim() === settled.current) return;
    const said = e.results.map((r) => [settled.current, r.transcript.trim()].filter(Boolean).join(" ")).filter(Boolean);
    if (!said.length) return;
    heard.current = said;
    setLive(said[0]);
    if (e.isFinal) settled.current = said[0];
    if (phase === "checking") return; // đã dừng, chỉ chờ "end"
    // Nghe ra đúng từ rồi → chấm luôn, khỏi chờ khoảng lặng
    if (saidWord(target.current, said[0])) stop();
    else after(PAUSE_MS, stop);
  });
  useSpeechRecognitionEvent("volumechange", (e) => {
    if (!on.current) return;
    Animated.timing(level, { toValue: Math.max(0, Math.min(1, e.value / 10)), duration: 90, useNativeDriver: true }).start();
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (on.current && e.error !== "aborted" && e.error !== "no-speech")
      failed.current = e.error === "language-not-supported" ? "unavailable" : "error";
  });
  useSpeechRecognitionEvent("end", () => {
    onCancelled.current?.();
    finish();
  });

  const cancelRef = useRef(cancel);
  useEffect(() => {
    cancelRef.current = cancel;
  });
  useEffect(() => () => void cancelRef.current(), [word]);

  return { phase, result, live, level, start, stop, cancel };
}
