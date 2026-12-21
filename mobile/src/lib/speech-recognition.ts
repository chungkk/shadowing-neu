import { EventEmitter, requireOptionalNativeModule, useEventListener } from "expo";
import type { ExpoSpeechRecognitionModule as RealModule, ExpoSpeechRecognitionNativeEventMap } from "expo-speech-recognition";

/**
 * Nhận dạng giọng nói trên máy — bọc an toàn: `expo-speech-recognition` gọi requireNativeModule ngay khi nạp,
 * bản app build trước khi có module native sẽ crash mọi màn có Player. Thiếu module → bản giả: báo "không có",
 * mọi lệnh là no-op, hook không nghe gì (Player tự quay về chấm sau khi ghi âm).
 */
type Module = typeof RealModule;

const native = requireOptionalNativeModule("ExpoSpeechRecognition");

/** Bản app có module nhận dạng (isRecognitionAvailable của thư viện lại xét theo ngôn ngữ máy, không phải tiếng Đức) */
export const hasSpeechRecognition = !!native;

const stub = Object.assign(new EventEmitter(), {
  isRecognitionAvailable: () => false,
  supportsRecording: () => false,
  requestPermissionsAsync: async () => ({ granted: false, canAskAgain: false, expires: "never", status: "denied" }),
  start: () => {},
  stop: () => {},
  abort: () => {},
}) as unknown as Module;

export const ExpoSpeechRecognitionModule: Module = native
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("expo-speech-recognition") as typeof import("expo-speech-recognition")).ExpoSpeechRecognitionModule
  : stub;

export function useSpeechRecognitionEvent<K extends keyof ExpoSpeechRecognitionNativeEventMap>(
  eventName: K,
  listener: (ev: ExpoSpeechRecognitionNativeEventMap[K]) => void,
) {
  // @ts-expect-error — giống thư viện gốc: kiểu listener của useEventListener hẹp hơn map sự kiện
  useEventListener(ExpoSpeechRecognitionModule, eventName, listener);
}
