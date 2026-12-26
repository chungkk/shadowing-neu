import { setIsAudioActiveAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View } from "react-native";
import { formatTime } from "@shared/subtitles";
import { api, thumb } from "@/lib/api";
import { C, R } from "@/lib/theme";
import { Text } from "./Text";

/** Phần trình phát mà Player dùng — cùng tên hàm với ref của react-native-youtube-iframe để Player dùng chung */
export type MediaHandle = {
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): Promise<number>;
};

export type PodcastState = "playing" | "paused" | "ended";

/** Chiều cao thẻ podcast (Player tính chỗ cho khung media) */
export const PODCAST_PLAYER_HEIGHT = 60;

/** Chờ tua xong lâu nhất chừng này rồi phát luôn */
const SEEK_WAIT_MS = 1200;

/**
 * Trình phát bài podcast trong app: expo-audio phát thẳng file gốc từ máy chủ podcast (như web, không qua server HalloVN).
 * Điều khiển giống YoutubePlayer: prop play / playbackRate, ref seekTo / getCurrentTime, báo trạng thái qua onChangeState.
 * Link audio lỗi → xin server lấy link mới từ RSS 1 lần (POST /lessons/<id>/refresh-audio) rồi phát tiếp đúng chỗ.
 */
export const PodcastPlayer = forwardRef<
  MediaHandle,
  {
    audioUrl: string;
    coverUrl?: string | null;
    width: number;
    play: boolean;
    playbackRate: number;
    lessonId?: number;
    onReady: () => void;
    onChangeState: (s: PodcastState) => void;
    onError: (msg: string) => void;
  }
>(function PodcastPlayer({ audioUrl, coverUrl, width, play, playbackRate, lessonId, onReady, onChangeState, onError }, ref) {
  // Nguồn của hook giữ cố định (đổi nguồn = hook tạo player mới); đổi link sau này dùng player.replace
  const [initialSrc] = useState(audioUrl);
  const [src, setSrc] = useState(audioUrl);
  // keepAudioSessionActive: không để expo-audio hẹn 100ms tắt AVAudioSession sau mỗi lần dừng hết câu
  const player = useAudioPlayer({ uri: initialSrc }, { updateInterval: 250, keepAudioSessionActive: true });
  const pendingSeek = useRef<number | null>(null);
  const status = useAudioPlayerStatus(player);
  const cb = useRef({ onReady, onChangeState, onError });
  useEffect(() => {
    cb.current = { onReady, onChangeState, onError };
  });

  // Phát chắc chắn có tiếng: sau ghi âm / nhận dạng giọng nói / đọc từ, AVAudioSession có thể đã bị tắt hoặc
  // player bị ngắt (prop play vẫn true) → play() im lặng. Kích hoạt lại phiên, phát, rồi thử lại 1 lần nếu vẫn đứng.
  const wantPlay = useRef(play);
  wantPlay.current = play;
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Đang dừng mà tua: chờ tua xong mới phát, không thì nghe lọt đoạn cũ trước khi sang câu mới
  const seeking = useRef(0); // số thứ tự lần tua đang chờ, 0 = không chờ
  const seekSeq = useRef(0);
  const seekTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ensurePlaying = useCallback(() => {
    if (seeking.current) return; // tua xong sẽ tự phát
    clearTimeout(retryTimer.current);
    player.play();
    void setIsAudioActiveAsync(true)
      .catch(() => {})
      .then(() => {
        if (wantPlay.current && !player.playing) player.play();
      });
    retryTimer.current = setTimeout(() => {
      if (wantPlay.current && !player.playing && player.isLoaded) {
        void setIsAudioActiveAsync(true)
          .catch(() => {})
          .then(() => {
            if (wantPlay.current && !player.playing) player.play();
          });
      }
    }, 350);
  }, [player]);
  useEffect(
    () => () => {
      clearTimeout(retryTimer.current);
      clearTimeout(seekTimer.current);
      seeking.current = 0;
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      seekTo: (t) => {
        const seq = ++seekSeq.current;
        seeking.current = player.playing ? 0 : seq;
        clearTimeout(seekTimer.current);
        const done = () => {
          if (seeking.current !== seq) return;
          seeking.current = 0;
          clearTimeout(seekTimer.current);
          // Cả khi player đã bị ngắt mà prop play không đổi (vẫn true) → effect bên dưới không chạy lại
          if (wantPlay.current && !player.playing) ensurePlaying();
        };
        // Sai số 0: mặc định iOS được tua lệch tuỳ ý, có thể rơi vào câu trước
        void player.seekTo(Math.max(0, t), 0, 0).then(done, done);
        seekTimer.current = setTimeout(done, SEEK_WAIT_MS); // máy không báo tua xong → vẫn phát
      },
      getCurrentTime: async () => player.currentTime,
    }),
    [player, ensurePlaying],
  );

  // Sẵn sàng (lần đầu / sau khi đổi sang link mới)
  const readyFor = useRef<string | null>(null);
  useEffect(() => {
    if (!status.isLoaded || readyFor.current === src) return;
    readyFor.current = src;
    if (pendingSeek.current !== null) {
      void player.seekTo(pendingSeek.current, 0, 0).catch(() => {});
      pendingSeek.current = null;
    }
    cb.current.onReady();
  }, [status.isLoaded, src, player]);

  // Phát / dừng theo prop play (như YoutubePlayer)
  useEffect(() => {
    if (play) ensurePlaying();
    else {
      clearTimeout(retryTimer.current);
      player.pause();
    }
  }, [play, player, src, ensurePlaying]);

  useEffect(() => {
    player.setPlaybackRate(playbackRate, "high");
  }, [playbackRate, player, src]);

  // Báo trạng thái khi thật sự đổi
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (status.didJustFinish) {
      wasPlaying.current = false;
      cb.current.onChangeState("ended");
      return;
    }
    if (status.playing === wasPlaying.current) return;
    wasPlaying.current = status.playing;
    cb.current.onChangeState(status.playing ? "playing" : "paused");
  }, [status.playing, status.didJustFinish]);

  // Lỗi phát → thử lấy link mới 1 lần
  const refreshed = useRef(false);
  useEffect(() => {
    if (!status.error) return;
    if (!lessonId || refreshed.current) {
      cb.current.onError(status.error);
      return;
    }
    refreshed.current = true;
    const at = player.currentTime;
    api<{ audioUrl: string }>(`/lessons/${lessonId}/refresh-audio`, { method: "POST" })
      .then((r) => {
        if (r.audioUrl === src) throw new Error(status.error ?? "");
        if (at > 0) pendingSeek.current = at;
        player.replace({ uri: r.audioUrl });
        setSrc(r.audioUrl);
      })
      .catch((e: Error) => cb.current.onError(e.message || status.error || ""));
  }, [status.error, lessonId, player, src]);

  const duration = status.duration || 0;
  const pct = duration ? Math.min(1, status.currentTime / duration) : 0;

  return (
    <View style={{ width, height: PODCAST_PLAYER_HEIGHT, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, backgroundColor: C.background }}>
      {/* Tên bài đã có trên thanh đầu màn → ở đây chỉ ảnh bìa nhỏ + tiến độ */}
      <Image source={thumb("pod:", "mq", coverUrl)} alt="" style={{ width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.card2 }} contentFit="cover" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ color: C.muted, fontSize: 11, fontVariant: ["tabular-nums"] }}>{formatTime(status.currentTime || 0)}</Text>
          <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: C.card2, overflow: "hidden" }}>
            <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: C.accent }} />
          </View>
          <Text style={{ color: C.muted, fontSize: 11, fontVariant: ["tabular-nums"] }}>{duration ? formatTime(duration) : "--:--"}</Text>
        </View>
      </View>
    </View>
  );
});
