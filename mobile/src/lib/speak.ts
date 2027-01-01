import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import * as Speech from "expo-speech";
import { API_URL, authHeaders } from "./api";

/**
 * Đọc tiếng Đức. Ưu tiên giọng neural như người Đức thật (server /tts tạo mp3, máy lưu cache → lần sau phát ngay, offline vẫn nghe).
 * Chưa đăng nhập / mất mạng / server chưa bật → lùi về giọng có sẵn của máy (expo-speech):
 * tự chọn giọng tốt nhất: de-DE trước, chất lượng cao (Enhanced — tải trong Cài đặt → Trợ năng → Nội dung được đọc) trước.
 * (Trước đây cho chọn giọng ở tab Tài khoản — lựa chọn cũ còn lưu trên máy được bỏ qua.)
 */

let voices: Speech.Voice[] | null = null;

/** Các giọng tiếng Đức trong máy, tốt nhất trước. `fresh` → đọc lại (vừa tải thêm giọng) */
export async function germanVoices(fresh = false): Promise<Speech.Voice[]> {
  if (voices?.length && !fresh) return voices;
  try {
    const rank = (v: Speech.Voice) => (v.language === "de-DE" ? 0 : 2) + (v.quality === Speech.VoiceQuality.Enhanced ? 0 : 1);
    voices = (await Speech.getAvailableVoicesAsync())
      .filter((v) => v.language.toLowerCase().startsWith("de"))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  } catch {
    voices = [];
  }
  return voices;
}

/** Tốc độ đọc thường (1×) của giọng máy; `speed` nhân với mức này (0,75× … 1,1×) */
const NORMAL_RATE = 0.95;
/** Đọc chậm: giọng máy / giọng neural (neural vốn đọc tự nhiên nên chỉ hãm vừa phải) */
const SLOW_RATE = 0.6;
const SLOW_NEURAL = 0.7;
/** Chờ giọng neural tải về tối đa chừng này rồi đọc bằng giọng máy (từ / cụm ngắn: bấm là phải có tiếng ngay) */
const WAIT_MS = 6000;
const WAIT_SHORT_MS = 1500;
const SHORT_CHARS = 40;
/** Quá giờ chờ thì việc tải vẫn chạy tiếp → lần bấm sau có sẵn giọng neural */
const FETCH_TIMEOUT_MS = 20_000;

// ---- Giọng neural: file mp3 cache trên máy ----

/** Server báo chưa bật giọng neural (503) → khỏi hỏi lại trong lần mở app này */
let neuralOff = false;
const pending = new Map<string, Promise<File | null>>();

// Băm câu thành tên file (cyrb53 — đủ tránh trùng cho vài nghìn câu)
function hash(s: string) {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const clean = (text: string) => text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

/** Thư mục mp3 trên máy. "tts" (bản cũ) có lẫn file câm do server từng tạo hỏng → bỏ cả thư mục, tải lại dần */
const CACHE_DIR = "tts2";
let oldCacheCleared = false;
function clearOldCache() {
  if (oldCacheCleared) return;
  oldCacheCleared = true;
  try {
    const old = new Directory(Paths.cache, "tts");
    if (old.exists) old.delete();
  } catch {}
}

/** Từ / cụm tối đa 3 từ (như isShortText trên server): bản lưu trước 2027-01-01 có file đọc kiểu Anh → đổi tên file để tải lại */
const fileName = (text: string) => `${hash(text)}${text.split(" ").length <= 3 ? "-de2" : ""}.mp3`;

/** File mp3 giọng neural của `text` (tải về nếu chưa có); null = không lấy được → dùng giọng máy */
function neuralFile(text: string): Promise<File | null> {
  text = clean(text);
  const headers = authHeaders();
  if (neuralOff || !headers || !text) return Promise.resolve(null);
  clearOldCache();
  const dir = new Directory(Paths.cache, CACHE_DIR);
  const file = new File(dir, fileName(text));
  if (file.exists && file.size > 0) return Promise.resolve(file);
  let job = pending.get(file.uri);
  if (!job) {
    job = (async () => {
      const abort = new AbortController(); // AbortSignal.timeout chưa chắc có trên Hermes
      const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
      try {
        dir.create({ idempotent: true, intermediates: true });
        await File.downloadFileAsync(`${API_URL}/api/v1/tts?v=3&text=${encodeURIComponent(text)}`, file, {
          headers,
          idempotent: true,
          signal: abort.signal,
        });
        return file.exists && file.size > 0 ? file : null;
      } catch (e) {
        if (String(e).includes("503")) neuralOff = true;
        if (file.exists) file.delete();
        return null;
      } finally {
        clearTimeout(timer);
        pending.delete(file.uri);
      }
    })();
    pending.set(file.uri, job);
  }
  return job;
}

/** Như neuralFile nhưng không chờ quá lâu: hết giờ → null (đọc bằng giọng máy), file vẫn tải nốt cho lần sau */
async function neuralInTime(text: string): Promise<File | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), text.length <= SHORT_CHARS ? WAIT_SHORT_MS : WAIT_MS);
  });
  try {
    return await Promise.race([neuralFile(text), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Tải sẵn giọng neural (vd. câu sắp ôn) để lúc bấm nghe là phát ngay */
export const prefetchGerman = (text: string) => void neuralFile(text);

let player: AudioPlayer | null = null;
let loadedUri: string | null = null;
/** onEnd của lần phát neural đang chạy — gọi đúng 1 lần (hết câu hoặc bị dừng, như onStopped của giọng máy) */
let playing: (() => void) | undefined;
let activeNeural = false;
let activeSpeech = false;
let watch: ReturnType<typeof setInterval> | undefined;
let playFallback: (() => void) | undefined;
const unwatch = () => {
  clearInterval(watch);
  watch = undefined;
};
const finish = () => {
  unwatch();
  playFallback = undefined;
  activeNeural = false;
  const cb = playing;
  playing = undefined;
  cb?.();
};

function neuralPlayer() {
  if (!player) {
    // keepAudioSessionActive: tránh expo-audio hẹn giờ 100ms tắt AVAudioSession sau pause()/hết câu, gây chập chờn khi bấm nghe lại ngay
    player = createAudioPlayer(null, { keepAudioSessionActive: true, updateInterval: 100 });
    player.addListener("playbackStatusUpdate", (s) => {
      if (s.didJustFinish) finish();
      else if (s.error && activeNeural) {
        loadedUri = null;
        const fb = playFallback;
        playFallback = undefined;
        if (fb) fb();
        else finish();
      }
    });
  }
  return player;
}

/** Chờ AVPlayerItem nạp xong từ đĩa trước khi gọi play() (file local thường chỉ mất ~5–30ms) */
function waitLoaded(p: AudioPlayer, timeoutMs = 800): Promise<boolean> {
  if (p.isLoaded) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sub.remove();
      resolve(ok);
    };
    const sub = p.addListener("playbackStatusUpdate", (s) => {
      if (s.error) done(false);
      else if (s.isLoaded) done(true);
    });
    const timer = setTimeout(() => done(p.isLoaded), timeoutMs);
    if (p.isLoaded) done(true);
  });
}

/** Dừng mọi tiếng đang đọc (neural + giọng máy) */
async function halt() {
  player?.pause();
  finish();
  if (activeSpeech) {
    activeSpeech = false;
    await Speech.stop().catch(() => {});
  }
}

const WATCH_MS = 200;
const STUCK_LIMIT = 6; // ~1,2 giây không nhúc nhích

/** Mỗi lần đọc / dừng tăng 1 → lần đọc đang chờ (await) mà đã bị dừng hoặc bị lần sau thay thì không phát nữa */
let gen = 0;

export async function speakGerman(text: string, opts: { slow?: boolean; speed?: number; voice?: string; onEnd?: () => void } = {}) {
  const cleaned = clean(text);
  const my = ++gen;
  await halt();
  if (my !== gen) return opts.onEnd?.(); // như onStopped của câu bị dừng
  if (!cleaned) return opts.onEnd?.();
  // Vẫn có tiếng khi gạt công tắc im lặng + kích hoạt AVAudioSession trước khi play() để không bị mất tiếng
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: "mixWithOthers" }).catch(() => {});
  await setIsAudioActiveAsync(true).catch(() => {});
  if (my !== gen) return opts.onEnd?.();

  const speakDevice = async () => {
    const voice = opts.voice ?? (await germanVoices())[0]?.identifier;
    if (my !== gen) return opts.onEnd?.();
    activeSpeech = true;
    const done = () => {
      if (my === gen) activeSpeech = false; // câu cũ báo dừng muộn không được xoá cờ của câu mới
      opts.onEnd?.();
    };
    Speech.speak(cleaned, {
      language: "de-DE",
      voice,
      useApplicationAudioSession: true,
      rate: opts.slow ? SLOW_RATE : NORMAL_RATE * (opts.speed ?? 1),
      onDone: done,
      onStopped: done,
      onError: done,
    });
  };

  // Chọn giọng máy cụ thể (opts.voice) → không dùng neural
  const file = opts.voice ? null : await neuralInTime(cleaned);
  // Bị dừng giữa lúc chuẩn bị (vd. bấm thu âm) → không phát chồng lên lượt thu
  if (my !== gen) return opts.onEnd?.();
  if (file) {
    try {
      const p = neuralPlayer();
      if (loadedUri === file.uri && p.isLoaded) {
        // Cùng file đang sẵn trong AVPlayer → tua về đầu thay vì replace() lại từ đầu
        await p.seekTo(0, 0, 0);
      } else {
        loadedUri = file.uri;
        p.replace({ uri: file.uri });
        const ready = await waitLoaded(p);
        if (my !== gen) return opts.onEnd?.();
        if (!ready) {
          loadedUri = null;
          if (p.currentStatus.error) {
            try { file.delete(); } catch {}
          }
          return await speakDevice();
        }
      }
      if (my !== gen) return opts.onEnd?.();
      p.setPlaybackRate(opts.slow ? SLOW_NEURAL : (opts.speed ?? 1), "high");
      playing = opts.onEnd;
      activeNeural = true;
      const toDevice = (dropFile: boolean) => {
        if (my !== gen) return;
        unwatch();
        p.pause();
        loadedUri = null;
        activeNeural = false;
        playing = undefined;
        playFallback = undefined;
        if (dropFile) {
          try { file.delete(); } catch {}
        }
        void speakDevice();
      };
      playFallback = () => toDevice(true);
      p.play();
      // Canh xem tiếng có thật sự chạy: YouTube / micro vừa nhả AVAudioSession có thể làm play() bị ngắt, kể cả khi đã nhích được
      // một chút. Đứng im → bật lại phiên âm thanh và phát tiếp; vẫn im → giọng máy (đã đọc được một đoạn thì thôi)
      let at = 0;
      let stuck = 0;
      watch = setInterval(() => {
        if (my !== gen || !activeNeural) return unwatch();
        const now = p.currentTime;
        if (now > at + 0.01) {
          at = now;
          stuck = 0;
          return;
        }
        if (p.duration > 0 && now >= p.duration - 0.05) return finish();
        stuck++;
        if (stuck >= STUCK_LIMIT) return at > 0.3 ? finish() : toDevice(!!p.currentStatus.error);
        if (p.playing) return;
        void setIsAudioActiveAsync(true)
          .catch(() => {})
          .then(() => {
            if (my === gen && activeNeural && !p.playing) p.play();
          });
      }, WATCH_MS);
      return;
    } catch {
      unwatch();
      loadedUri = null;
      playFallback = undefined;
      playing = undefined;
      activeNeural = false;
      try { file.delete(); } catch {}
    }
  }
  await speakDevice();
}

export const stopSpeaking = () => {
  gen++;
  return halt();
};
