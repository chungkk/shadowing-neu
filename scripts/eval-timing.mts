/**
 * ⚠ KHÔNG dùng để chỉnh mức bù thời gian: mốc chuẩn ở đây là phụ đề tự động YouTube, lệch khác nhau theo từng video, và audio
 * itag 139 trễ hơn bản trình duyệt phát ~0,1 s → từng dẫn tới bù sai 0,2 s cho podcast. Mốc độc lập: forced alignment (wav2vec2).
 *
 * Đo độ khớp giữa câu luyện và audio — KHÔNG gọi API nào (chạy lại thoải mái sau mỗi lần sửa).
 *
 * Dữ liệu: data/eval/timing-fixture.json = [{ videoId, whisper: Segment[], youtube: Segment[] }]
 *   - whisper: kết quả Whisper v2 đã lưu (transcript_cache `yt:<id>:whisper-v2` trên VPS)
 *   - youtube: phụ đề tự động tiếng Đức của cùng video (có mốc bắt đầu từng từ) → làm mốc chuẩn gần đúng
 *   Xuất lại từ VPS (chỉ đọc): xem cuối file này.
 * Audio (tuỳ chọn, để đo khoảng lặng): data/eval/audio/<videoId>.m4a — tải: yt-dlp -f 139 -o 'data/eval/audio/%(id)s.%(ext)s' <id>
 *
 * Chạy: node --conditions=react-server scripts/eval-timing.mts [--lead 0.12] [--post] [--verbose]
 *   --lead  giây trình phát bắt đầu sớm trước câu (mặc định PLAY_LEAD như ShadowPlayer, không lấn vào câu trước)
 *   --post  áp lại hậu xử lý của audio-prep (canh khoảng lặng + kẹp từ dài) lên bản đã lưu — cần audio
 *   --shift / --shift-end  dời THÊM mốc bắt đầu / hết từ của Whisper (ngoài phần bù có sẵn trong tokenize) để thử mức bù khác
 *
 * Chỉ số (mốc chuẩn = lúc bắt đầu từ trong phụ đề tự động YouTube, bản thân nó cũng lệch ±0,1–0,2 s):
 *   start   = lúc bắt đầu phát − lúc bắt đầu từ đầu câu   (âm: phát sớm; dương: mất âm đầu)
 *   late%   = bắt đầu phát trễ hơn từ đầu câu > 0,05 s        → nghe mất âm đầu
 *   early%  = bắt đầu phát sớm hơn > 0,5 s                     → nghe lẫn đuôi câu trước / khoảng lặng dài
 *   bleed%  = dừng sau khi từ đầu câu kế tiếp đã bắt đầu > 0,05 s → nghe lẫn câu sau
 *   cut%    = dừng < 0,2 s sau lúc bắt đầu từ cuối câu           → cụt từ cuối
 *   clean%  = câu không dính lỗi nào ở trên (chỉ tính câu đo được cả đầu lẫn cuối)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mergeIntoSentences, PLAY_LEAD, playFrom, tokenize, type Segment } from "../src/lib/subtitles.ts";
import { clampLongWords, parseSilences, snapToSilences, type Silence } from "../src/lib/word-align.ts";

const args = process.argv.slice(2);
const flag = (k: string) => args.includes(k);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LEAD = Number(opt("--lead", String(PLAY_LEAD))); // mặc định = trình phát thật (PLAY_LEAD)
const POST = flag("--post");
const POST_PARTS = opt("--post-parts", "snap,clamp").split(","); // bật riêng từng bước hậu xử lý
const SHIFT = Number(opt("--shift", "0")); // dời mốc BẮT ĐẦU từ của Whisper sớm lên chừng này giây (bù độ trễ của Whisper)
const SHIFT_END = Number(opt("--shift-end", String(SHIFT))); // …và mốc HẾT từ
const VERBOSE = flag("--verbose");
const NOISE = opt("--noise", "-35"); // ngưỡng khoảng lặng (dB), như audio-prep
const ONLY = opt("--only", ""); // chỉ các video này (cách nhau dấu phẩy)

const DIR = path.resolve("data/eval");
type Item = { videoId: string; whisper: Segment[]; youtube: Segment[] };
const items: Item[] = (JSON.parse(readFileSync(path.join(DIR, "timing-fixture.json"), "utf8")) as Item[]).filter(
  (x) => !ONLY || ONLY.split(",").includes(x.videoId),
);

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Khoảng lặng của audio, đúng tham số như audio-prep.ts detectSilences (lưu cache cạnh file audio) */
async function detect(videoId: string): Promise<Silence[] | null> {
  const audio = path.join(DIR, "audio", `${videoId}.m4a`);
  if (!existsSync(audio)) return null;
  const cache = path.join(DIR, "audio", `${videoId}.silences.${NOISE}.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, "utf8"));
  const { spawnSync } = await import("node:child_process");
  const ff = (af: string) => spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", audio, "-vn", "-af", af, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stderr;
  const sil = parseSilences(ff(`silencedetect=noise=${NOISE}dB:d=0.25`));
  writeFileSync(cache, JSON.stringify(sil));
  return sil;
}

function lcs(a: string[], b: string[]): [number, number][] {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] && a[i] === b[j]) out.push([i++, j++]);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return out;
}

const q = (xs: number[], p: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : NaN);
const r2 = (x: number) => Math.round(x * 100) / 100;

type Row = { video: string; n: number; startMed: number; late: number; early: number; bleed: number; cut: number; clean: number };
const rows: Row[] = [];
const all = { starts: [] as number[], late: 0, early: 0, nStart: 0, bleed: 0, nBleed: 0, cut: 0, nCut: 0, clean: 0, nClean: 0, sentences: 0 };

for (const it of items) {
  let segs: Segment[] = SHIFT || SHIFT_END
    ? it.whisper.map((s) => ({
        ...s,
        start: s.start - SHIFT,
        end: s.end - SHIFT_END,
        ...(s.words ? { words: s.words.map(([t, w, e]) => (e === undefined ? [t - SHIFT, w] : [t - SHIFT, w, Math.max(t - SHIFT, e - SHIFT_END)])) } : {}),
      }) as Segment)
    : it.whisper;
  if (POST) {
    const sil = await detect(it.videoId);
    if (sil) {
      if (POST_PARTS.includes("snap")) segs = snapToSilences(segs, sil);
      if (POST_PARTS.includes("clamp")) segs = clampLongWords(segs);
    }
    else if (VERBOSE) console.error(`(chưa có audio ${it.videoId} → bỏ qua --post)`);
  }
  const sents = mergeIntoSentences(segs);
  const toks = tokenize(segs);
  // từ thứ k của toks ↔ câu nào (câu = các từ liền nhau theo thứ tự)
  const first: number[] = [];
  let c = 0;
  for (const s of sents) {
    first.push(c);
    c += s.text.split(/\s+/).filter(Boolean).length;
  }
  if (c !== toks.length) throw new Error(`${it.videoId}: số từ câu (${c}) ≠ số từ (${toks.length})`);

  const yt = it.youtube.flatMap((s) => s.words ?? []).map(([t, w]) => ({ t, n: norm(w) }));
  // chỉ so trong phạm vi Whisper có chữ
  const lastT = toks.at(-1)?.t ?? 0;
  const ytIn = yt.filter((x) => x.t <= lastT + 5);
  const map = new Map<number, number>();
  for (const [i, j] of lcs(toks.map((x) => norm(x.w)), ytIn.map((x) => x.n))) map.set(i, ytIn[j].t);

  const starts: number[] = [];
  let late = 0, early = 0, bleed = 0, nBleed = 0, cut = 0, nCut = 0, clean = 0, nClean = 0;
  sents.forEach((s, k) => {
    const prev = sents[k - 1];
    const playStart = LEAD === PLAY_LEAD ? playFrom(sents, k) : Math.max(0, s.start - LEAD, prev ? Math.min(prev.end, s.start) : 0);
    const a = map.get(first[k]);
    const lastIdx = (first[k + 1] ?? toks.length) - 1;
    const z = map.get(lastIdx);
    const nx = k + 1 < sents.length ? map.get(first[k + 1]) : undefined;
    let ok = true;
    let measured = 0;
    if (a !== undefined) {
      const d = playStart - a;
      starts.push(d);
      if (d > 0.05) {
        late++;
        ok = false;
      }
      if (d < -0.5) {
        early++;
        ok = false;
      }
      measured++;
      if (VERBOSE && d > 0.3) console.log(`  trễ ${r2(d)}s ${it.videoId}@${r2(a)} "${s.text.slice(0, 50)}"`);
    }
    if (nx !== undefined) {
      nBleed++;
      if (s.end - nx > 0.05) {
        bleed++;
        ok = false;
      }
      measured++;
    }
    if (z !== undefined) {
      nCut++;
      if (s.end - z < 0.2) {
        cut++;
        ok = false;
      }
    }
    if (measured === 2) {
      nClean++;
      if (ok) clean++;
    }
  });
  rows.push({ video: it.videoId, n: sents.length, startMed: r2(q(starts, 0.5)), late: pct(late, starts.length), early: pct(early, starts.length), bleed: pct(bleed, nBleed), cut: pct(cut, nCut), clean: pct(clean, nClean) });
  all.starts.push(...starts);
  Object.assign(all, {
    late: all.late + late, early: all.early + early, nStart: all.nStart + starts.length, bleed: all.bleed + bleed, nBleed: all.nBleed + nBleed,
    cut: all.cut + cut, nCut: all.nCut + nCut, clean: all.clean + clean, nClean: all.nClean + nClean, sentences: all.sentences + sents.length,
  });
}

console.table(rows);
console.log(
  `TỔNG (lead ${LEAD}s, shift ${SHIFT}/${SHIFT_END}s${POST ? ", --post" : ""}): ${all.sentences} câu · start trung vị ${r2(q(all.starts, 0.5))}s (p10 ${r2(q(all.starts, 0.1))}, p90 ${r2(q(all.starts, 0.9))})` +
    ` · late ${pct(all.late, all.nStart)}% · early ${pct(all.early, all.nStart)}% · bleed ${pct(all.bleed, all.nBleed)}% · cut ${pct(all.cut, all.nCut)}% · CLEAN ${pct(all.clean, all.nClean)}%`,
);

/*
Xuất lại fixture từ VPS (chỉ đọc DB):
  ssh oracle 'C=$(docker ps --format "{{.Names}}" | grep mmmxvvm5 | head -1); docker exec -i $C node --input-type=module -' <<'EOF' > data/eval/timing-fixture.json
  import { DatabaseSync } from "node:sqlite";
  const db = new DatabaseSync("/app/data/shadow.db", { readOnly: true });
  const out = [];
  for (const r of db.prepare("SELECT key, data FROM transcript_cache WHERE key GLOB 'yt:*:whisper-v2' AND key NOT GLOB 'yt:pod:*'").all()) {
    const v = r.key.split(":")[1];
    for (const c of db.prepare("SELECT data FROM transcript_cache WHERE key GLOB ?").all(`ytp:${v}:*`)) {
      const d = JSON.parse(c.data);
      if (!d.track?.auto || !(d.track.languageCode ?? "").startsWith("de") || !d.segments?.some((s) => s.words)) continue;
      out.push({ videoId: v, whisper: JSON.parse(r.data).segments, youtube: d.segments });
      break;
    }
  }
  process.stdout.write(JSON.stringify(out));
  EOF
*/
