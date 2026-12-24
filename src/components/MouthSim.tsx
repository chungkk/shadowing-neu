"use client";

import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import { Eye, Snail, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import MouthSide from "@/components/MouthSide";
import { REST, mix, mouthAt, parseIpa, totalDur, type Shape } from "@/lib/mouth";
import { speakGerman, stopSpeaking } from "@/lib/speak";

/** Giọng trình duyệt không cho biết đang đọc tới đâu → ước lượng: số giây cho 1 đơn vị độ dài */
const SEC_PER_UNIT = 0.1;
const SLOW_BROWSER = 0.7; // đo thực tế: giọng máy đặt 0,6× vẫn đọc nhanh hơn mức đó

/** Quay chậm không tiếng: số giây cho 1 đơn vị độ dài */
const SEC_SILENT = 0.7;
/** Chạm một âm: miệng chuyển dần sang dáng đó trong chừng này giây */
const SEC_MOVE = 0.3;

/** Khoảng có tiếng trong file mp3 (bỏ im lặng đầu / cuối) để miệng bắt đầu và khép đúng lúc */
const ranges = new Map<string, Promise<[number, number] | null>>(); // mỗi file chỉ dò một lần
function voicedRange(url: string) {
  let job = ranges.get(url);
  if (!job) ranges.set(url, (job = findVoice(url)));
  return job;
}

async function findVoice(url: string): Promise<[number, number] | null> {
  try {
    const data = await (await fetch(url)).arrayBuffer();
    const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data);
    const ch = buf.getChannelData(0);
    const win = Math.round(buf.sampleRate / 100);
    const levels: number[] = [];
    for (let i = 0; i < ch.length; i += win) {
      let peak = 0;
      for (let j = i; j < Math.min(i + win, ch.length); j++) peak = Math.max(peak, Math.abs(ch[j]));
      levels.push(peak);
    }
    const floor = levels.reduce((a, b) => Math.max(a, b), 0) * 0.04;
    const first = levels.findIndex((l) => l > floor);
    const last = levels.findLastIndex((l) => l > floor);
    return last > first ? [first / 100, (last + 1) / 100] : null;
  } catch {
    return null;
  }
}

/** Miệng nhìn thẳng. Răng trên cố định theo hộp sọ; môi, hàm dưới và lưỡi di chuyển. */
function MouthPicture({ shape: m, label }: { shape: Shape; label: string }) {
  const id = useId();
  const cx = 160;
  const y0 = 112; // đường khép môi
  const yc = y0 + m.low * 0.22; // hai mép
  const top = y0 - m.up;
  const bot = y0 + m.low;
  const W = m.w + m.corner;
  const lu = 15 * m.lip;
  const ll = 20 * m.lip;
  const x = (n: number) => cx + n;

  const inner =
    `M${x(-m.w)},${yc} C${x(-m.w * 0.82)},${yc + (top - yc) * 0.75} ${x(-m.w * 0.42)},${top} ${cx},${top}` +
    ` C${x(m.w * 0.42)},${top} ${x(m.w * 0.82)},${yc + (top - yc) * 0.75} ${x(m.w)},${yc}` +
    ` C${x(m.w * 0.85)},${yc + (bot - yc) * 0.8} ${x(m.w * 0.5)},${bot} ${cx},${bot}` +
    ` C${x(-m.w * 0.5)},${bot} ${x(-m.w * 0.85)},${yc + (bot - yc) * 0.8} ${x(-m.w)},${yc}Z`;
  const bow = Math.min(15, W * 0.3);
  const upper =
    `M${x(-W)},${yc} C${x(-W * 0.72)},${yc + (top - lu - yc) * 0.62} ${x(-bow * 1.8)},${top - lu - 1} ${x(-bow)},${top - lu}` +
    ` Q${x(-bow * 0.4)},${top - lu + 1} ${cx},${top - lu + 4} Q${x(bow * 0.4)},${top - lu + 1} ${x(bow)},${top - lu}` +
    ` C${x(bow * 1.8)},${top - lu - 1} ${x(W * 0.72)},${yc + (top - lu - yc) * 0.62} ${x(W)},${yc}`;
  const outer =
    upper +
    ` C${x(W * 0.82)},${yc + (bot + ll - yc) * 0.72} ${x(W * 0.48)},${bot + ll} ${cx},${bot + ll}` +
    ` C${x(-W * 0.48)},${bot + ll} ${x(-W * 0.82)},${yc + (bot + ll - yc) * 0.72} ${x(-W)},${yc}Z`;

  const lowerTeeth = y0 + 2 + m.gap;
  const tongueTop = y0 + m.gap - 3 + (-6 - m.gap) * m.tongue;
  const tw = 44 - 20 * m.tip; // bề ngang phần trên của lưỡi
  const tongue =
    `M${x(-50)},${y0 + 80} C${x(-50)},${tongueTop + 12} ${x(-tw)},${tongueTop} ${cx},${tongueTop}` +
    ` C${x(tw)},${tongueTop} ${x(50)},${tongueTop + 12} ${x(50)},${y0 + 80}Z`;
  const teeth = [-46, -32, -16, 0, 16, 32]; // mép trái từng răng
  const chin = m.gap * 0.55;

  return (
    <svg viewBox="75 36 170 180" role="img" aria-label={label} className="block w-full">
      <defs>
        <clipPath id={`${id}in`}>
          <path d={inner} />
        </clipPath>
        <linearGradient id={`${id}skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d3b8" />
          <stop offset="1" stopColor="#ebb996" />
        </linearGradient>
        <linearGradient id={`${id}lip`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9474d" />
          <stop offset="0.55" stopColor="#d0626a" />
          <stop offset="1" stopColor="#c0525a" />
        </linearGradient>
      </defs>
      <rect width="320" height="236" fill={`url(#${id}skin)`} />
      {/* Mũi, nhân trung */}
      <g fill="none" stroke="#c98d69" strokeWidth="3" strokeLinecap="round">
        <path d="M124,32 C118,46 132,54 142,47 C150,54 170,54 178,47 C188,54 202,46 196,32" />
        <path d={`M152,62 L150,${top - lu - 7} M168,62 L170,${top - lu - 7}`} strokeWidth="2" opacity="0.5" />
        {/* Nếp dưới môi, cằm hạ theo hàm */}
        <path d={`M${x(-24)},${bot + ll + 10} Q${cx},${bot + ll + 16} ${x(24)},${bot + ll + 10}`} opacity="0.55" />
        <path d={`M${x(-46)},${206 + chin} Q${cx},${224 + chin} ${x(46)},${206 + chin}`} opacity="0.45" />
      </g>
      <path d={outer} fill={`url(#${id}lip)`} />
      <path d={`M${x(-W * 0.34)},${bot + ll * 0.52} Q${cx},${bot + ll * 0.72} ${x(W * 0.34)},${bot + ll * 0.52}`} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="4" strokeLinecap="round" />
      <path d={inner} fill="#4a1218" stroke="#7d252c" strokeWidth="2" />
      <g clipPath={`url(#${id}in)`}>
        <path d={tongue} fill="#e07f86" />
        <path d={`M${cx},${tongueTop + 7} V${y0 + 70}`} stroke="#b9525b" strokeWidth="2" opacity="0.6" />
        <g fill="#fffdf6" stroke="#d9cfc0" strokeWidth="1">
          {teeth.map((t) => (
            <rect key={t} x={x(t)} y={y0 - 24} width={t === -46 || t === 32 ? 14 : 16} height="26" rx="4" />
          ))}
          {teeth.map((t) => (
            <rect key={t} x={x(t * 0.86 - 1)} y={lowerTeeth} width="13.5" height="30" rx="4" />
          ))}
        </g>
      </g>
      {/* f, v: răng trên tì lên môi dưới */}
      {m.bite > 0.02 && (
        <g fill="#fffdf6" stroke="#d9cfc0" strokeWidth="1" opacity={m.bite}>
          {[-32, -16, 0, 16].map((t) => (
            <rect key={t} x={x(t)} y={y0 - 7} width="16" height={t === -32 || t === 16 ? 10 : 11} rx="4" />
          ))}
        </g>
      )}
    </svg>
  );
}

/** Khẩu hình của 1 từ: mở ra là đọc và chạy luôn; bấm nghe thì miệng cử động theo tiếng, chạm từng âm để dừng lại xem kỹ. Đổi từ → truyền `key={word}`. */
export default function MouthSim({ word, ipa }: { word: string; ipa: string }) {
  const phones = useMemo(() => parseIpa(ipa), [ipa]);
  const [view, setView] = useState<{ shape: Shape; index: number }>({ shape: REST, index: -1 });
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);
  const run = useRef(0);

  useEffect(() => {
    return () => {
      run.current = -1;
      cancelAnimationFrame(frame.current);
      stopSpeaking();
    };
  }, [word]);

  function play(slow: boolean) {
    stopSpeaking();
    cancelAnimationFrame(frame.current);
    const my = Math.max(0, run.current) + 1;
    run.current = my;
    setPlaying(true);
    speakGerman(word, {
      slow,
      onStart: (audio) => {
        if (run.current !== my) return;
        cancelAnimationFrame(frame.current);
        const guess = (totalDur(phones) * SEC_PER_UNIT) / (slow ? SLOW_BROWSER : 1);
        let range: [number, number] | null = null; // null = chưa dò xong → miệng còn khép
        if (audio) void voicedRange(audio.src).then((r) => (range = r ?? [0, audio.duration || guess]));
        const t0 = performance.now();
        const tick = () => {
          let p = (performance.now() - t0) / 1000 / guess;
          if (audio) {
            p = range ? (audio.currentTime - range[0]) / (range[1] - range[0]) : -1;
          }
          setView(mouthAt(phones, p));
          frame.current = requestAnimationFrame(tick);
        };
        tick();
      },
      onEnd: () => {
        if (run.current !== my) return;
        cancelAnimationFrame(frame.current);
        setView({ shape: REST, index: -1 });
        setPlaying(false);
      },
    });
  }

  /** Quay chậm cả từ, không tiếng: đủ chậm để nhìn lưỡi đi từ âm này sang âm kia */
  function watch() {
    stopSpeaking(); // gọi onEnd của lần nghe trước → miệng về nghỉ
    cancelAnimationFrame(frame.current);
    setPlaying(false);
    const t0 = performance.now();
    const secs = totalDur(phones) * SEC_SILENT;
    const tick = () => {
      const p = (performance.now() - t0) / 1000 / secs;
      setView(mouthAt(phones, p));
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Chuyển tới một âm rồi giữ yên; âm ghép (au, z, pf…) đi qua cả hai dáng */
  function hold(index: number) {
    const from = view.shape;
    stopSpeaking();
    cancelAnimationFrame(frame.current);
    setPlaying(false);
    const stops = [from, ...phones[index].shapes];
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const t = (now - t0) / 1000 / SEC_MOVE;
      // Mỗi dáng: 1 nhịp chuyển + 1 nhịp giữ
      const i = Math.min(Math.floor(t / 2), stops.length - 2);
      setView({ shape: mix(stops[i], stops[i + 1], Math.min(1, t - i * 2)), index });
      if (t < (stops.length - 1) * 2) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  // Mở ra là đọc và chạy luôn một lần
  const start = useEffectEvent(() => {
    if (phones.length) play(false);
  });
  useEffect(() => {
    const id = requestAnimationFrame(() => start());
    return () => cancelAnimationFrame(id);
  }, [word]);

  const active = phones[view.index];
  if (!phones.length) return <p className="py-6 text-center text-sm text-muted">Từ này chưa có khẩu hình.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto grid w-full max-w-[520px] grid-cols-[7fr_3fr] items-end gap-2.5">
        <div className="overflow-hidden rounded-2xl border border-line">
          <MouthSide shape={view.shape} voiced={!!active?.voiced} label={active ? `Mặt cắt nghiêng âm ${active.ipa}` : "Mặt cắt nghiêng, miệng nghỉ"} />
        </div>
        <div className="overflow-hidden rounded-2xl">
          <MouthPicture shape={view.shape} label={active ? `Khẩu hình âm ${active.ipa}` : "Miệng khép"} />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Từng âm trong từ">
        {phones.map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => hold(i)}
            aria-pressed={view.index === i}
            className={`min-h-11 min-w-11 rounded-xl px-2.5 font-mono text-lg font-semibold ${view.index === i ? "bg-accent-dark text-on-accent" : "tint-accent"}`}
          >
            {p.ipa}
          </button>
        ))}
      </div>
      <p className="min-h-[4.5rem] text-center text-[15px] leading-6">
        {active && !playing ? (
          <>
            {active.tip}
            <span className="block text-sm text-muted">
              {active.voiced ? "Cổ họng có rung" : "Cổ họng không rung"} · {active.nasal ? "hơi ra mũi" : "hơi ra miệng"}
            </span>
          </>
        ) : <span className="text-muted">Chạm vào từng âm để dừng lại xem kỹ và đọc mẹo.</span>}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="primary" onClick={() => play(false)}>
          <Volume2 className="size-4" /> Nghe
        </Button>
        <Button size="sm" onClick={() => play(true)}>
          <Snail className="size-4" /> Nghe chậm
        </Button>
        <Button size="sm" onClick={watch}>
          <Eye className="size-4" /> Quay chậm
        </Button>
      </div>
    </div>
  );
}
