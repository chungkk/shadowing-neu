import { Platform } from "react-native";
import { API_URL } from "./api";
import { ExpoSpeechRecognitionModule, hasSpeechRecognition } from "./speech-recognition";
import { packOf, type Pack } from "./speech-mode";

const LOCALE = "de-DE";
/** Mạng chậm hơn chừng này thì coi như mất mạng: thà nghe trên máy còn hơn để người học chờ */
const PING_MS = 1200;
const PACK_MS = 1000;

const within = <T,>(ms: number, job: Promise<T>, late: T) =>
  new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(late), ms);
    job.then(resolve, () => resolve(late)).finally(() => clearTimeout(timer));
  });

/** Có mạng không: server trả lời gì cũng tính là có */
export function isOnline(): Promise<boolean> {
  const abort = new AbortController();
  const ping = fetch(`${API_URL}/api/health`, { method: "HEAD", signal: abort.signal }).then(() => true);
  return within(PING_MS, ping, false).finally(() => abort.abort());
}

/**
 * Máy nghe tiếng Đức khi mất mạng được không. iOS không cho hỏi riêng tiếng Đức (supportsOnDeviceRecognition của
 * thư viện xét theo ngôn ngữ máy) → "unknown", cứ thử. Android 12 trở xuống → "none".
 */
export async function germanPack(): Promise<Pack> {
  if (!hasSpeechRecognition) return "none";
  if (Platform.OS !== "android") return "unknown";
  return within(PACK_MS, ExpoSpeechRecognitionModule.getSupportedLocales({}).then((r) => packOf(r, LOCALE)), "none");
}

/** Android 13+: nhờ hệ thống tải gói tiếng Đức. false = không tải được */
export const downloadGermanPack = () =>
  ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: LOCALE }).then(
    () => true,
    () => false,
  );
