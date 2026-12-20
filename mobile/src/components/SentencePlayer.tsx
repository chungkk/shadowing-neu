import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from "react-native-youtube-iframe";
import { C, R } from "@/lib/theme";
import { Text } from "./Text";

/** Một câu để phát: YouTube (`yt`) hoặc file audio (`audio`), từ `start` tới `end` giây */
export type Track = { key: string; yt?: string; audio?: string; start: number; end: number };

type Props = {
  track: Track;
  round: number; // tăng = nghe lại câu này từ đầu
  paused: boolean;
  rate: number;
  width: number;
  title: string; // tên tập (thẻ podcast)
  onDone: () => void; // phát hết câu (đã tự dừng)
  onPaused: (paused: boolean) => void; // người dùng chạm dừng / phát ngay trên video
};

const LEAD = 0.25; // bắt đầu sớm một chút: phụ đề hay lệch muộn, tránh mất âm đầu
const TAIL = 0.45; // nghe hết hơi cuối câu rồi mới dừng
const span = (t: Track) => ({ from: Math.max(0, t.start - LEAD), until: t.end + TAIL });
/** iOS báo "paused" trễ khi đang nạp / tua → bỏ qua trong khoảng này sau mỗi lần phát (như màn học) */
const GRACE_MS = 1500;
/** Thẻ podcast thấp hơn khung video (không có hình) */
export const PODCAST_HEIGHT = 76;

/**
 * YouTube: một WebView dùng suốt; đổi video thì react-native-youtube-iframe gọi loadVideoById (luôn từ 0:00)
 * → tua tới đầu câu ngay khi video bắt đầu tải. Không có sự kiện thời gian → hỏi vị trí 6–7 lần / giây.
 */
function YtClip({ track, round, paused, rate, width, onDone, onPaused }: Props) {
  const ref = useRef<YoutubeIframeRef>(null);
  const cur = `${track.key}#${round}`;
  const [held, setHeld] = useState(""); // câu đã phát xong (giữ dừng trong lúc chờ chuyển câu)
  const pending = useRef<number | null>(span(track).from); // cần tua tới khi video vừa nạp
  const ready = useRef(false);
  const shown = useRef(track.yt);
  const done = useRef(false);
  const startedAt = useRef(0); // đặt khi bắt đầu câu (effect bên dưới)
  const live = useRef({ track, cur, onDone, onPaused });
  useEffect(() => {
    live.current = { track, cur, onDone, onPaused };
  });

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setHeld(live.current.cur);
    live.current.onDone();
  };

  // Câu mới / nghe lại
  useEffect(() => {
    done.current = false;
    startedAt.current = Date.now();
    const { from } = span(track);
    if (ready.current && shown.current === track.yt) {
      pending.current = null;
      ref.current?.seekTo(from, true);
    } else pending.current = from; // video khác: thư viện đang nạp → tua khi bắt đầu tải
    shown.current = track.yt;
  }, [track.key, round]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi đổi câu / nghe lại

  // Quá cuối câu → dừng, báo xong
  useEffect(() => {
    const timer = setInterval(() => {
      if (done.current || pending.current !== null || !ready.current) return;
      void ref.current
        ?.getCurrentTime()
        .then((t) => {
          if (t >= span(live.current.track).until) finish();
        })
        .catch(() => {});
    }, 150);
    return () => clearInterval(timer);
  }, []); // finish đọc giá trị mới qua ref

  return (
    <YoutubePlayer
      ref={ref}
      width={width}
      height={(width * 9) / 16}
      videoId={track.yt}
      play={!paused && held !== cur}
      playbackRate={rate}
      initialPlayerParams={{ start: Math.floor(span(track).from), controls: false, rel: false, modestbranding: true, iv_load_policy: 3, preventFullScreen: true }}
      webViewProps={{ allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: false }}
      onReady={() => {
        ready.current = true;
      }}
      onChangeState={(s: PLAYER_STATES) => {
        if ((s === PLAYER_STATES.BUFFERING || s === PLAYER_STATES.PLAYING) && pending.current !== null) {
          ref.current?.seekTo(pending.current, true);
          pending.current = null;
        }
        if (done.current) return;
        if (s === PLAYER_STATES.PLAYING) live.current.onPaused(false);
        else if (s === PLAYER_STATES.PAUSED && Date.now() - startedAt.current > GRACE_MS) live.current.onPaused(true);
        else if (s === PLAYER_STATES.ENDED) finish();
      }}
    />
  );
}

/** Podcast: mỗi file audio một player (key = link) — nạp xong thì tua tới câu rồi phát */
function AudioClip({ track, round, paused, rate, title, onDone, onPaused }: Props) {
  const player = useAudioPlayer({ uri: track.audio! }, { updateInterval: 150, keepAudioSessionActive: true });
  const status = useAudioPlayerStatus(player);
  const cur = `${track.key}#${round}`;
  const [held, setHeld] = useState("");
  const done = useRef(false);
  const play = !paused && held !== cur;
  const { from, until } = span(track);

  const startedAt = useRef(0); // đặt khi bắt đầu câu (effect bên dưới)
  useEffect(() => {
    if (!status.isLoaded) return;
    done.current = false;
    startedAt.current = Date.now();
    void player.seekTo(from).catch(() => {});
  }, [track.key, round, status.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi đổi câu / nghe lại / vừa nạp

  useEffect(() => {
    if (!status.isLoaded) return;
    if (play) player.play();
    else player.pause();
  }, [play, status.isLoaded, player, cur]);

  useEffect(() => {
    player.setPlaybackRate(rate, "high");
  }, [rate, player, status.isLoaded]);

  useEffect(() => {
    if (done.current || !status.playing || status.currentTime < until) return;
    done.current = true;
    player.pause();
    setHeld(cur);
    onDone();
  }, [status.currentTime]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ xét theo nhịp thời gian

  // Dừng / phát bằng nút trên màn khoá, tai nghe… → báo lên thanh điều khiển
  const was = useRef(false);
  useEffect(() => {
    if (status.playing === was.current) return;
    was.current = status.playing;
    if (done.current || !status.isLoaded) return;
    if (status.playing) onPaused(false);
    else if (Date.now() - startedAt.current > GRACE_MS) onPaused(true);
  }, [status.playing]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi trạng thái phát đổi

  return (
    <View style={{ height: PODCAST_HEIGHT, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, backgroundColor: C.card2 }}>
      <SymbolView name="headphones" size={30} tintColor={C.accentText} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontSize: 14, fontWeight: "700" }} numberOfLines={2}>
          {title}
        </Text>
        <Text style={{ color: C.muted, fontSize: 12, fontVariant: ["tabular-nums"] }}>
          {status.isLoaded ? `Podcast · ${fmt(status.currentTime)}` : "Podcast · …"}
        </Text>
      </View>
    </View>
  );
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Phát đúng đoạn của một câu rồi báo `onDone`; video: khung 16:9 rộng `width`, podcast: thẻ thấp PODCAST_HEIGHT */
export function SentencePlayer(props: Props) {
  return (
    <View style={{ width: props.width, borderRadius: R.md, overflow: "hidden", backgroundColor: props.track.audio ? C.card2 : "#000" }}>
      {props.track.audio ? <AudioClip key={props.track.audio} {...props} /> : <YtClip {...props} />}
    </View>
  );
}
