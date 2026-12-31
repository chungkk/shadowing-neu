import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from "react-native-youtube-iframe";
import { YT_COMMAND_SHIM } from "./PlayerParts";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { R } from "@/lib/theme";

/** Một câu để phát: YouTube (`yt`), file audio (`audio`) đúng đoạn `from` → `until` giây (server tính, không lẫn câu kế bên), hoặc giọng đọc của máy (`tts` = câu cần đọc) */
export type Track = { key: string; yt?: string; audio?: string; tts?: string; from: number; until: number };

type Props = {
  track: Track;
  round: number; // tăng = nghe lại câu này từ đầu
  paused: boolean;
  rate: number;
  width: number;
  next?: { yt: string; from: number }; // câu kế tiếp ở video YouTube khác → nạp sẵn ở trình phát thứ hai
  onDone: (key: string) => void; // phát hết câu `key` (đã tự dừng)
  onStart?: (key: string) => void; // đã phát vào trong câu (YouTube nạp xong)
  onError?: (key: string) => void; // video YouTube không phát được
  onPaused: (paused: boolean) => void; // người dùng chạm dừng / phát ngay trên video, tai nghe, màn khoá…
};

/** iOS báo "paused" trễ khi đang nạp / tua → bỏ qua trong khoảng này sau mỗi lần phát (như màn học) */
const GRACE_MS = 1500;
/** Nạp sẵn: phát (tắt tiếng) tối đa chừng này rồi dừng, dù chưa nhận được "playing" */
const WARM_MS = 6000;
/** Sau khi tua mà vị trí vẫn chưa vào đoạn câu (lệnh tua bị mất khi video đang nạp) → tua lại */
const RESEEK_MS = 2500;

/**
 * Canh hết câu theo vị trí phát. Chỉ "xong" khi vị trí đã từng nằm trong đoạn câu rồi mới vượt `until` —
 * số đọc cũ ngay sau khi tua (vd. đang ở cuối câu trước / cuối câu vừa nghe) không làm câu mới kết thúc oan.
 * Vị trí chưa vào đoạn câu quá RESEEK_MS (lệnh tua bị mất) → trả "reseek" để tua lại, không phát trôi mãi.
 */
function useSpanGuard() {
  const armed = useRef(false);
  const seekAt = useRef(0);
  return {
    reset() {
      armed.current = false;
      seekAt.current = Date.now();
    },
    check(t: number, s: { from: number; until: number }): "end" | "reseek" | null {
      if (armed.current && t >= s.until) return "end";
      if (t >= s.from - 1 && t < s.until) armed.current = true;
      else if (!armed.current && Date.now() - seekAt.current > RESEEK_MS) {
        seekAt.current = Date.now();
        return "reseek";
      }
      return null;
    },
  };
}

type ClipProps = Pick<Props, "round" | "paused" | "rate" | "width" | "onDone" | "onStart" | "onError" | "onPaused"> & {
  vid: string;
  track: Track | null; // câu đang phát — chỉ có ở trình phát đang dùng
  preloadAt: number; // vị trí mở video lần đầu (trình phát chờ: đầu câu kế tiếp)
};

/**
 * Một video YouTube = một WebView (key = id video, không bao giờ đổi video bằng loadVideoById) →
 * mọi sự kiện / vị trí đọc được chắc chắn thuộc video này, không lẫn sang câu khác.
 * Đang chờ: tắt tiếng, mở sẵn ở đầu câu kế tiếp, phát chớp nhoáng cho YouTube tải rồi dừng.
 * Đang dùng: tua tới đầu câu, phát, hỏi vị trí 6–7 lần / giây, quá cuối câu thì dừng và báo xong (đúng một lần mỗi lượt).
 */
function YtClip({ vid, track, preloadAt, round, paused, rate, width, onDone, onStart, onError, onPaused }: ClipProps) {
  const ref = useRef<YoutubeIframeRef>(null);
  const gen = track ? `${track.key}#${round}` : ""; // lượt phát hiện tại (đổi câu / nghe lại = lượt mới)
  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState(""); // lượt đã phát xong → giữ dừng trong lúc chờ chuyển câu
  const [warmed, setWarmed] = useState(false);
  const play = track ? !paused && held !== gen : !warmed;
  // Thư viện chỉ gửi playVideo / pauseVideo khi prop `play` ĐỔI → video tự chạy lại lúc đang dừng (sự kiện đến muộn,
  // seek trên video chưa phát…) sẽ không bị dừng. `kick` bật `play` thoáng qua rồi tắt → gửi lại pauseVideo.
  const [kick, setKick] = useState(false);
  useEffect(() => {
    if (!kick) return;
    const id = setTimeout(() => setKick(false), 50);
    return () => clearTimeout(id);
  }, [kick]);
  const done = useRef(false);
  const startedAt = useRef(0);
  const asking = useRef(0); // lúc gửi lệnh hỏi vị trí đang chờ trả lời (0 = không có)
  const guard = useSpanGuard();
  const live = useRef({ track, gen, play, onDone, onStart, onError, onPaused });
  useEffect(() => {
    live.current = { track, gen, play, onDone, onStart, onError, onPaused };
  });

  const finish = () => {
    const { track: t, gen: g } = live.current;
    if (!t || done.current) return;
    done.current = true;
    setHeld(g);
    live.current.onDone(t.key);
  };

  // Lượt mới (đổi câu / nghe lại / vừa thành trình phát chính / vừa sẵn sàng) → tua tới đầu câu
  useEffect(() => {
    if (!track || !ready) return;
    done.current = false;
    startedAt.current = Date.now();
    guard.reset();
    ref.current?.seekTo(track.from, true);
  }, [gen, ready]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi sang lượt mới

  // Nạp sẵn không chờ mãi
  useEffect(() => {
    if (track || warmed || !ready) return;
    const stop = setTimeout(() => setWarmed(true), WARM_MS);
    return () => clearTimeout(stop);
  }, [track, warmed, ready]);

  // Hỏi vị trí — trình phát đang dùng, đang phát: canh hết câu; câu trả lời của lượt cũ bị bỏ.
  // Đang dừng (hết câu / bấm dừng / ô chờ): vẫn hỏi thưa (~0,6 giây) — vị trí còn tăng tức video vẫn chạy mà
  // không báo "đang phát" (pauseVideo bị lỡ) → gửi lại pauseVideo, không để video phát trôi sang câu sau.
  const idlePos = useRef<number | null>(null);
  const idleAt = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => {
      const { track: t, gen: g, play: p } = live.current;
      if (asking.current && Date.now() - asking.current < 1000) return;
      if (!p) {
        if (Date.now() - idleAt.current < 600) return;
        idleAt.current = Date.now();
        asking.current = Date.now();
        ref.current
          ?.getCurrentTime()
          .then((pos) => {
            const last = idlePos.current;
            idlePos.current = pos;
            if (!live.current.play && last !== null && pos - last > 0.25) setKick(true);
          })
          .catch(() => {})
          .finally(() => (asking.current = 0));
        return;
      }
      idlePos.current = null;
      if (!t || done.current) return;
      asking.current = Date.now();
      ref.current
        ?.getCurrentTime()
        .then((pos) => {
          if (g !== live.current.gen || done.current) return;
          const r = guard.check(pos, t);
          if (r === "end") finish();
          else if (r === "reseek") ref.current?.seekTo(t.from, true);
          else if (pos > t.from + 0.1 && pos < t.until) live.current.onStart?.(t.key);
        })
        .catch(() => {})
        .finally(() => (asking.current = 0));
    }, 150);
    return () => clearInterval(timer);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- đọc giá trị mới qua ref

  return (
    <YoutubePlayer
      ref={ref}
      width={width}
      height={(width * 9) / 16}
      videoId={vid}
      play={play || kick}
      mute={!track}
      playbackRate={rate}
      initialPlayerParams={{ start: Math.floor(track ? track.from : preloadAt), controls: false, rel: false, modestbranding: true, iv_load_policy: 3, preventFullScreen: true }}
      webViewProps={{ injectedJavaScript: YT_COMMAND_SHIM, injectedJavaScriptForMainFrameOnly: true, allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: false }}
      onReady={() => setReady(true)}
      onError={() => live.current.track && live.current.onError?.(live.current.track.key)}
      onChangeState={(s: PLAYER_STATES) => {
        // Đang muốn dừng mà video lại chạy → dừng lại (khung video không nhận chạm, nên "đang phát" lúc này không phải do người dùng)
        if (s === PLAYER_STATES.PLAYING && !live.current.play) {
          setWarmed(true); // video đã nạp → ô chờ không cần phát chớp nữa
          setKick(true);
          return;
        }
        if (!live.current.track) {
          if (s === PLAYER_STATES.PLAYING) setWarmed(true); // đã tải tới đầu câu kế tiếp → dừng chờ
          return;
        }
        if (s === PLAYER_STATES.PLAYING) setWarmed(true); // đã nạp → nếu sau này thành ô chờ thì không phát chớp nữa
        if (done.current) return;
        if (s === PLAYER_STATES.PLAYING) live.current.onPaused(false);
        else if (s === PLAYER_STATES.PAUSED && Date.now() - startedAt.current > GRACE_MS) live.current.onPaused(true);
        else if (s === PLAYER_STATES.ENDED) finish();
      }}
    />
  );
}

type Slots = { v: [string | undefined, string | undefined]; act: 0 | 1; key: string };

/**
 * Xếp video vào 2 ô: video câu hiện tại ở ô chính, video câu kế tiếp ở ô kia. Video không còn cần thì bỏ (WebView bị huỷ → im hẳn).
 * Video kế tiếp thành video hiện tại → chỉ đổi ô chính, WebView đã nạp sẵn giữ nguyên.
 */
function arrange(prev: Slots, cur: string | undefined, next: string | undefined): Slots {
  const keep = (x: string | undefined) => (x === cur || x === next ? x : undefined);
  const v: Slots["v"] = [keep(prev.v[0]), keep(prev.v[1])];
  let act = prev.act;
  if (cur && v[act] !== cur) {
    if (v[1 - act] === cur) act = (1 - act) as 0 | 1;
    else v[act] = cur;
  }
  if (next && next !== cur && !v.includes(next)) {
    const free = cur ? 1 - act : v[act] === undefined ? act : 1 - act;
    v[free] = next;
  }
  return { v, act, key: `${cur}|${next}` };
}

/** Hai ô YouTube luân phiên; ô đang dùng nằm trên, ô chờ ẩn phía sau. Mỗi ô: key = id video */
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
        const isAct = vid === cur;
        return (
          <View
            key={i}
            pointerEvents="none" // điều khiển chỉ qua nút của app (chạm khung YouTube sẽ tự phát / mở lớp nút của YouTube)
            style={{ position: "absolute", top: 0, left: 0, width: props.width, height: h, opacity: isAct ? 1 : 0, zIndex: isAct ? 1 : 0 }}
          >
            <YtClip
              key={vid}
              vid={vid}
              track={isAct ? props.track : null}
              preloadAt={vid === next ? props.next!.from : 0}
              round={props.round}
              paused={props.paused}
              rate={props.rate}
              width={props.width}
              onDone={props.onDone}
              onStart={props.onStart}
              onError={props.onError}
              onPaused={props.onPaused}
            />
          </View>
        );
      })}
    </View>
  );
}

/** Podcast: mỗi file audio một player (key = link), không có khung riêng — tên tập đã ở dòng nguồn */
function AudioClip({ track, round, paused, rate, onDone, onPaused }: Props) {
  const player = useAudioPlayer({ uri: track.audio! }, { updateInterval: 50, keepAudioSessionActive: true });
  const status = useAudioPlayerStatus(player);
  const gen = `${track.key}#${round}`;
  const [held, setHeld] = useState("");
  const done = useRef(false);
  const startedAt = useRef(0);
  const guard = useSpanGuard();
  const play = !paused && held !== gen;

  const finish = () => {
    if (done.current) return;
    done.current = true;
    player.pause();
    setHeld(gen);
    onDone(track.key);
  };

  // Lượt mới / vừa nạp xong → tua tới đầu câu
  useEffect(() => {
    if (!status.isLoaded) return;
    done.current = false;
    startedAt.current = Date.now();
    guard.reset();
    void player.seekTo(track.from).catch(() => {});
  }, [gen, status.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi sang lượt mới / vừa nạp

  useEffect(() => {
    if (!status.isLoaded) return;
    if (play) player.play();
    else player.pause();
  }, [play, status.isLoaded, player, gen]);

  useEffect(() => {
    player.setPlaybackRate(rate, "high");
  }, [rate, player, status.isLoaded]);

  useEffect(() => {
    if (done.current || !status.isLoaded) return;
    if (status.didJustFinish) return finish(); // hết file
    if (!status.playing) return;
    const r = guard.check(status.currentTime, track);
    if (r === "end") finish();
    else if (r === "reseek") void player.seekTo(track.from).catch(() => {});
  }, [status.currentTime, status.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ xét theo nhịp thời gian

  // Dừng / phát bằng nút trên màn khoá, tai nghe… → báo lên thanh điều khiển
  const was = useRef(false);
  useEffect(() => {
    if (status.playing === was.current) return;
    was.current = status.playing;
    if (done.current || !status.isLoaded) return;
    if (status.playing) onPaused(false);
    else if (Date.now() - startedAt.current > GRACE_MS) onPaused(true);
  }, [status.playing]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ khi trạng thái phát đổi

  return null;
}

/** Giọng đọc của máy: đọc cả câu mỗi lượt; dừng rồi phát tiếp = đọc lại từ đầu câu (giọng máy không dừng giữa chừng được) */
function TtsClip({ track, round, paused, rate, onDone }: Props) {
  const gen = `${track.key}#${round}`;
  const [held, setHeld] = useState("");
  const play = !paused && held !== gen;
  useEffect(() => {
    if (!play) return;
    let alive = true;
    void speakGerman(track.tts!, {
      speed: rate,
      onEnd: () => {
        if (!alive) return; // bị dừng / sang câu khác
        setHeld(gen);
        onDone(track.key);
      },
    });
    return () => {
      alive = false;
      void stopSpeaking();
    };
  }, [play, gen, rate]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ đọc lại khi sang lượt / dừng / đổi tốc độ
  return null;
}

/**
 * Phát đúng đoạn của một câu rồi báo `onDone(key)`. Không có file audio → `tts` đọc bằng giọng máy. Video: khung 16:9 rộng `width`; podcast: không có khung.
 * Câu podcast vẫn giữ ô YouTube (cao 0) để video của câu kế tiếp được nạp sẵn.
 */
export function SentencePlayer(props: Props) {
  return (
    <View style={{ width: props.width, borderRadius: R.md, overflow: "hidden", backgroundColor: "#000" }}>
      {props.track.audio && <AudioClip key={props.track.audio} {...props} />}
      {props.track.tts && <TtsClip {...props} />}
      {(props.track.yt || props.next) && <YtPair {...props} />}
    </View>
  );
}
