import { setAudioModeAsync } from "expo-audio";
import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";
import { SPEECH_CHECK_MIN_MS, type SpeechState } from "@/components/PlayerParts";
import { api, fileForm } from "./api";
import { useAuth } from "./auth";
import { micDenied } from "./dialogs";
import { useI18n } from "./i18n";
import { compareSpeech } from "./speech-check";
import { ExpoSpeechRecognitionModule, hasSpeechRecognition, useSpeechRecognitionEvent } from "./speech-recognition";

const playbackMode = () => setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
const drop = (uri: string) => {
  try {
    new File(uri).delete();
  } catch {}
};

/**
 * Nói theo một câu ở màn Tra câu, như Shadowing: chữ máy nghe được hiện ngay lúc nói; dừng thì gửi bản ghi cho server chấm
 * (khách, hoặc server lỗi: chấm theo chữ máy nghe được). Bản ghi chỉ giữ trong lúc mở màn để nghe lại. `key` = câu.
 */
export function useSentenceSpeech() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [recKey, setRecKey] = useState<string | null>(null); // câu đang thu
  const [live, setLive] = useState<{ key: string; text: string } | null>(null);
  const [checks, setChecks] = useState<Record<string, SpeechState>>({});
  const [recordings, setRecordings] = useState<Record<string, string>>({});
  const [level] = useState(() => new Animated.Value(0));
  const cur = useRef<{ key: string; target: string } | null>(null);
  const files = useRef<Record<string, string>>({});
  const settled = useRef(""); // các đoạn đã chốt của lượt này
  const heard = useRef("");
  const startedAt = useRef(0);
  const saved = useRef(false); // lượt này đã có file ghi ("audioend")
  const busy = useRef(false);

  const setCheck = (key: string, s: SpeechState) => setChecks((c) => ({ ...c, [key]: s }));

  const onFile = (key: string, target: string, uri: string, ms: number) => {
    saved.current = true;
    if (files.current[key] && files.current[key] !== uri) drop(files.current[key]);
    files.current[key] = uri;
    setRecordings((r) => ({ ...r, [key]: uri }));
    if (ms < SPEECH_CHECK_MIN_MS) return setCheck(key, { error: t("player.speechShort") });
    const text = heard.current;
    if (!user) return setCheck(key, { result: compareSpeech(target, text) });
    setCheck(key, { loading: true });
    const body = fileForm(uri);
    body.append("target", target);
    api<{ text: string }>("/speech", { method: "POST", body, timeoutMs: 60_000 }).then(
      (r) => files.current[key] === uri && setCheck(key, { result: compareSpeech(target, r.text) }),
      (e: Error) => files.current[key] === uri && setCheck(key, text ? { result: compareSpeech(target, text) } : { error: e.message }),
    );
  };

  useSpeechRecognitionEvent("result", (e) => {
    if (!cur.current) return;
    const text = [settled.current, e.results[0]?.transcript?.trim() ?? ""].filter(Boolean).join(" ");
    if (e.isFinal) settled.current = text;
    heard.current = text;
    setLive({ key: cur.current.key, text });
  });
  useSpeechRecognitionEvent("audiostart", (e) => {
    if (cur.current) startedAt.current = e.timestamp;
  });
  useSpeechRecognitionEvent("audioend", (e) => {
    if (cur.current && e.uri) onFile(cur.current.key, cur.current.target, e.uri, Math.max(0, e.timestamp - startedAt.current));
  });
  useSpeechRecognitionEvent("volumechange", (e) => {
    if (cur.current) Animated.timing(level, { toValue: Math.max(0, Math.min(1, e.value / 10)), duration: 90, useNativeDriver: true }).start();
  });
  useSpeechRecognitionEvent("end", () => {
    const c = cur.current;
    if (!c) return;
    cur.current = null;
    setRecKey(null);
    level.setValue(0);
    // Máy không trả file ghi → vẫn chấm theo chữ nghe được
    if (!saved.current) setCheck(c.key, heard.current ? { result: compareSpeech(c.target, heard.current) } : { error: t("word.sayError") });
    void playbackMode();
  });

  const stop = () => {
    if (!cur.current) return;
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {}
  };

  /** `before`: dừng mọi tiếng đang phát, gọi khi đã được phép dùng micro */
  const start = async (key: string, target: string, before: () => void) => {
    if (busy.current || cur.current) return;
    if (!hasSpeechRecognition) return setCheck(key, { error: t("word.sayUnavailable") });
    busy.current = true;
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) return micDenied();
      before();
      cur.current = { key, target };
      settled.current = "";
      heard.current = "";
      saved.current = false;
      startedAt.current = Date.now();
      setLive({ key, text: "" });
      setRecKey(key);
      ExpoSpeechRecognitionModule.start({
        lang: "de-DE",
        interimResults: true,
        continuous: true,
        maxAlternatives: 1,
        addsPunctuation: false,
        iosTaskHint: "dictation",
        iosCategory: { category: "playAndRecord", categoryOptions: ["defaultToSpeaker", "allowBluetooth"], mode: "default" },
        androidAudioFocus: true,
        recordingOptions: { persist: true, outputSampleRate: 16000, outputEncoding: "pcmFormatInt16" },
        volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      });
    } catch {
      cur.current = null;
      setRecKey(null);
      setCheck(key, { error: t("word.sayError") });
      void playbackMode();
    } finally {
      busy.current = false;
    }
  };

  useEffect(
    () => () => {
      if (cur.current) {
        cur.current = null;
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {}
        void playbackMode();
      }
      Object.values(files.current).forEach(drop);
      files.current = {};
    },
    [],
  );

  return { recKey, live, checks, recordings, level, start, stop };
}
