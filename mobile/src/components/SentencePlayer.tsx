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
  next?: { yt: string; start: number }; // câu kế tiếp ở video YouTube khác → nạp sẵn ở trình phát thứ hai
  onDone: () => void; // phát hết câu (đã tự dừng)
  onPaused: (paused: boolean) => void; // người dùng chạm dừng / phát ngay trên video
};

const LEAD = 0.25; // bắt đầu sớm một chút: phụ đề hay lệch muộn, tránh mất âm đầu
const TAIL = 0.45; // nghe hết hơi cuối câu rồi mới dừng
const span = (t: Track) => ({ from: Math.max(0, t.start - LEAD), until: t.end + TAIL });
/** iOS báo "paused" trễ khi đang nạp / tua → bỏ qua trong khoảng này sau mỗi lần phát (như màn học) */
const GRACE_MS = 1500;
/** Nạp sẵn: phát (tắt tiếng) tối đa chừng này rồi dừng, dù chưa nhận được "playing" */
const WARM_MS = 6000;
/** Thẻ podcast thấp hơn khung video (không có hình) */
export const PODCAST_HEIGHT = 76;

type SlotProps = Omit<Props, "title" | "next" | "track"> & {
  vid: string; // video đang nằm trong trình phát này
  track: Track | null; // câu đang phát — chỉ có ở trình phát đang dùng
  warmFrom?: number; // trình phát chờ: nạp sẵn tới giây này
};

/**
 * Một trình phát YouTube (WebView giữ suốt). Đang dùng: phát đúng đoạn câu rồi dừng, hỏi vị trí 6–7 lần / giây.
 * Đang chờ: tắt tiếng, tua tới đầu câu kế tiếp, phát chớp nhoáng cho YouTube tải dữ liệu rồi dừng —
 * tới lượt thì chỉ cần bật tiếng và phát, không phải nạp video từ đầu.
 * Đổi `vid` thì react-native-youtube-iframe gọi loadVideoById (luôn từ 0:00) → tua tới đích ngay khi video bắt đầu tải.
 */
function YtSlot({ vid, track, warmFrom, round, paused, rate, width, onDone, onPaused }: SlotProps) {
  const active = !!track;
  const ref = useRef<YoutubeIframeRef>(null);
  const cur = track ? `${track.key}#${round}` : "";
  const [held, setHeld] = useState(""); // câu đã phát xong (giữ dừng trong lúc chờ chuyển câu)
  const warmKey = warmFrom === undefined ? "" : `${vid}@${warmFrom}`;
  const [cooled, setCooled] = useState(""); // warmKey đã nạp sẵn xong
  const warm = !active && !!warmKey && cooled !== warmKey; // đang phát tắt tiếng để nạp sẵn
  const target = track ? span(track).from : (warmFrom ?? 0);
  const pending = useRef<number | null>(target); // cần tua tới khi video vừa nạp
  const ready = useRef(false);
  const loaded = useRef(vid); // video đã đưa vào trình phát
  const done = useRef(false);
  const startedAt = useRef(0); // đặt khi bắt đầu câu (effect bên dưới)
  const live = useRef({ track, cur, active, warmKey, onDone, onPaused });
  useEffect(() => {
    live.current = { track, cur, active, warmKey, onDone, onPaused };
  });

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setHeld(live.current.cur);
    live.current.onDone();
  };

  const goTo = (t: number) => {
    if (ready.current && loaded.current === vid && pending.current === null) {
      pending.current = null;
      ref.current?.seekTo(t, true);
    } else pending.current = t; // video khác: thư viện đang nạp → tua khi bắt đầu tải
    loaded.current = vid;
  };

  // Câu mới / nghe lại / vừa được chọn làm trình phát chính
  useEffect(() => {
    if (!track) return;
    done.current = false;
    startedAt.current = Date.now();
    goTo(span(track).from);
  }, [track?.key, round, vid]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi đổi câu / nghe lại

  // Trình phát chờ: nạp sẵn câu kế tiếp
  useEffect(() => {
    if (active || warmFrom === undefined) return;
    goTo(warmFrom);
    const stop = setTimeout(() => setCooled(warmKey), WARM_MS);
    return () => clearTimeout(stop);
  }, [active, vid, warmFrom]); // eslint-disable-line react-hooks/exhaustive-deps -- goTo đọc ref

  // Quá cuối câu → dừng, báo xong
  useEffect(() => {
    const timer = setInterval(() => {
      const t0 = live.current.track;
      if (!t0 || done.current || pending.current !== null || !ready.current) return;
      void ref.current
        ?.getCurrentTime()
        .then((t) => {
          if (live.current.track && t >= span(live.current.track).until) finish();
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
      videoId={vid}
      play={active ? !paused && held !== cur : warm}
      mute={!active}
      playbackRate={rate}
      initialPlayerParams={{ start: Math.floor(target), controls: false, rel: false, modestbranding: true, iv_load_policy: 3, preventFullScreen: true }}
      webViewProps={{ allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: false }}
      onReady={() => {
        ready.current = true;
      }}
      onChangeState={(s: PLAYER_STATES) => {
        if ((s === PLAYER_STATES.BUFFERING || s === PLAYER_STATES.PLAYING) && pending.current !== null) {
          ref.current?.seekTo(pending.current, true);
          pending.current = null;
          return;
        }
        if (!live.current.active) {
          if (s === PLAYER_STATES.PLAYING) setCooled(live.current.warmKey); // đã tải tới đầu câu kế tiếp → dừng chờ
          return;
        }
        if (done.current) return;
        if (s === PLAYER_STATES.PLAYING) live.current.onPaused(false);
        else if (s === PLAYER_STATES.PAUSED && Date.now() - startedAt.current > GRACE_MS) live.current.onPaused(true);
        else if (s === PLAYER_STATES.ENDED) finish();
      }}
    />
  );
}

type Slots = { v: [string | undefined, string | undefined]; act: 0 | 1; key: string };

/** Xếp video vào 2 trình phát: câu hiện tại ở trình phát chính; video của câu kế tiếp nằm sẵn ở trình phát kia */
function arrange(prev: Slots, cur: string | undefined, next: string | undefined): Slots {
  const v: Slots["v"] = [...prev.v];
  let act = prev.act;
  if (cur) {
    if (v[act] !== cur) {
      if (v[1 - act] === cur) act = (1 - act) as 0 | 1;
      else v[act] = cur;
    }
    if (next && next !== cur) v[1 - act] = next;
  } else if (next && !v.includes(next)) v[1 - act] = next; // câu hiện tại là podcast
  return { v, act, key: `${cur}|${next}` };
}

/** Hai trình phát YouTube luân phiên; khung đang dùng nằm trên, khung chờ ẩn phía sau */
function YtPair(props: Props) {
  const cur = props.track.yt;
  const next = props.next?.yt;
  const key = `${cur}|${next}`;
  const [slots, setSlots] = useState<Slots>(() => arrange({ v: [undefined, undefined], act: 0, key: "" }, cur, next));
  let s = slots;
  if (s.key !== key) {
    s = arrange(s, cur, next);
    setSlots(s); // điều chỉnh theo props ngay trong lúc render (React cho phép, không cần effect)
  }
  const h = (props.width * 9) / 16;
  return (
    <View style={{ width: props.width, height: cur ? h : 0, overflow: "hidden" }}>
      {s.v.map((vid, i) => {
        if (!vid) return null;
        const isAct = !!cur && i === s.act;
        return (
          <View
            key={i}
            pointerEvents={isAct ? "auto" : "none"}
            style={{ position: "absolute", top: 0, left: 0, width: props.width, height: h, opacity: isAct ? 1 : 0, zIndex: isAct ? 1 : 0 }}
          >
            <YtSlot
              vid={vid}
              track={isAct ? props.track : null}
              warmFrom={!isAct && vid === next ? Math.max(0, props.next!.start - LEAD) : undefined}
              round={props.round}
              paused={props.paused}
              rate={props.rate}
              width={props.width}
              onDone={props.onDone}
              onPaused={props.onPaused}
            />
          </View>
        );
      })}
    </View>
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
  // Câu podcast vẫn giữ cặp trình phát YouTube (khung cao 0) để video kế tiếp được nạp sẵn
  return (
    <View style={{ width: props.width, borderRadius: R.md, overflow: "hidden", backgroundColor: props.track.audio ? C.card2 : "#000" }}>
      {props.track.audio && <AudioClip key={props.track.audio} {...props} />}
      {(props.track.yt || props.next) && <YtPair {...props} />}
    </View>
  );
}
