import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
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
export const PODCAST_PLAYER_HEIGHT = 96;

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
    title: string;
    channel?: string | null;
    width: number;
    play: boolean;
    playbackRate: number;
    lessonId?: number;
    onReady: () => void;
    onChangeState: (s: PodcastState) => void;
    onError: (msg: string) => void;
  }
>(function PodcastPlayer({ audioUrl, coverUrl, title, channel, width, play, playbackRate, lessonId, onReady, onChangeState, onError }, ref) {
  // Nguồn của hook giữ cố định (đổi nguồn = hook tạo player mới); đổi link sau này dùng player.replace
  const [initialSrc] = useState(audioUrl);
  const [src, setSrc] = useState(audioUrl);
  const player = useAudioPlayer({ uri: initialSrc }, { updateInterval: 250 });
  const pendingSeek = useRef<number | null>(null);
  const status = useAudioPlayerStatus(player);
  const cb = useRef({ onReady, onChangeState, onError });
  useEffect(() => {
    cb.current = { onReady, onChangeState, onError };
  });

  useImperativeHandle(
    ref,
    () => ({
      seekTo: (t) => void player.seekTo(Math.max(0, t)).catch(() => {}),
      getCurrentTime: async () => player.currentTime,
    }),
    [player],
  );

  // Sẵn sàng (lần đầu / sau khi đổi sang link mới)
  const readyFor = useRef<string | null>(null);
  useEffect(() => {
    if (!status.isLoaded || readyFor.current === src) return;
    readyFor.current = src;
    if (pendingSeek.current !== null) {
      void player.seekTo(pendingSeek.current).catch(() => {});
      pendingSeek.current = null;
    }
    cb.current.onReady();
  }, [status.isLoaded, src, player]);

  // Phát / dừng theo prop play (như YoutubePlayer)
  useEffect(() => {
    if (play) player.play();
    else player.pause();
  }, [play, player, src]);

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
    <View style={{ width, height: PODCAST_PLAYER_HEIGHT, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, backgroundColor: C.card }}>
      <Image source={thumb("pod:", "mq", coverUrl)} alt="" style={{ width: 68, height: 68, borderRadius: R.md, backgroundColor: C.card2 }} contentFit="cover" />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <SymbolView name="headphones" size={12} tintColor={C.muted} />
          <Text numberOfLines={1} style={{ flex: 1, color: C.muted, fontSize: 12, fontWeight: "600" }}>
            {channel || "Podcast"}
          </Text>
        </View>
        <Text numberOfLines={1} style={{ color: C.text, fontSize: 14, fontWeight: "700" }}>
          {title}
        </Text>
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
