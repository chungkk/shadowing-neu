import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { geminiFallbackProviders, isProviderCoolingDown, markProviderFailure, nextChatJsonProviders, noteHang, type LlmProvider } from "./ai-providers";
import type { Segment } from "./subtitles";
import { chatJson } from "./translate";
import type { Silence } from "./word-align";

/**
 * Gemini NGHE audio của bài học (không chỉ đọc chữ): một tai độc lập với Whisper / Nano / YouTube, và là trọng tài nghe lại
 * những chỗ các tai còn cãi nhau. Chỉ gửi audio công khai của bài học, không bao giờ gửi giọng người dùng.
 */
const CLIP = 42; // giây mỗi khúc: dài hơn thì hay bỏ sót chữ
const PARALLEL = 3;
const WAITS = [10, 20, 40, 60, 90]; // giây giữa các lần thử: Gemini miễn phí hay báo quá tải vài phút rồi hết
const JUDGE_BATCH = 10;

export type CutClip = (from: number, to: number, out: string) => Promise<void>;
export type Question = { from: number; to: number; before: string; options: string[]; after: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** `spare`: model phụ trước — chép cả bài tốn rất nhiều lượt, để dành lượt model chính cho dịch phụ đề */
const providers = (spare = false) => {
  const all = geminiFallbackProviders();
  const list = spare ? [...all.filter((p) => p.model !== all[0].model), ...all.filter((p) => p.model === all[0].model)] : all;
  return list.filter((p) => !isProviderCoolingDown(p));
};
export const geminiEarEnabled = () => geminiFallbackProviders().length > 0;

async function ask(mp3: string, text: string, json: boolean, spare = false): Promise<string> {
  let last = new Error("Gemini đang hết lượt.");
  for (let i = 0; i <= WAITS.length; i++) {
    const p: LlmProvider | undefined = providers(spare)[0];
    if (p) {
      try {
        const res = await fetch(p.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
          body: JSON.stringify({
            ...p.extra,
            model: p.model,
            temperature: 0,
            reasoning_effort: "low",
            ...(json ? { response_format: { type: "json_object" } } : {}),
            messages: [{ role: "user", content: [{ type: "text", text }, { type: "input_audio", input_audio: { data: mp3, format: "mp3" } }] }],
          }),
          signal: AbortSignal.timeout(60_000),
        });
        if (res.ok) {
          const data: { choices?: { message?: { content?: string } }[] } = await res.json();
          return data.choices?.[0]?.message?.content ?? "";
        }
        const detail = await res.text();
        markProviderFailure(p, res.status, res.headers.get("retry-after"), Date.now(), detail);
        last = new Error(`${p.name} ${res.status}: ${detail.replace(/\s+/g, " ").slice(0, 160)}`);
      } catch (e) {
        noteHang(p, e);
        last = e as Error;
      }
    }
    if (i < WAITS.length) await sleep(WAITS[i] * 1000); // việc nền: chờ được
  }
  throw last;
}

/** Chạy lần lượt nhưng vài việc cùng lúc */
async function each<T>(list: T[], work: (x: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, list.length) }, async () => {
      while (next < list.length) {
        const i = next++;
        await work(list[i], i);
      }
    }),
  );
}

/** Các khúc ≤ CLIP giây, cắt giữa khoảng lặng gần cuối khúc nhất */
export function planClips(duration: number, silences: Silence[]): [number, number][] {
  const mids = silences.map(([a, b]) => (a + b) / 2);
  const out: [number, number][] = [];
  for (let at = 0; at < duration - 0.5; ) {
    const end = duration - at <= CLIP + 4 ? duration : (mids.filter((m) => m > at + CLIP * 0.6 && m < at + CLIP).pop() ?? at + CLIP - 3);
    out.push([at, end]);
    at = end;
  }
  return out;
}

const HEAR = (title: string) =>
  `Schreibe wortwörtlich auf, was in dieser deutschen Aufnahme gesprochen wird (Video: „${title}“). Nichts glätten, nichts kürzen, nichts ergänzen; ` +
  "Umgangssprache so lassen. Nur den gesprochenen Text, ohne Sprecher und Zeitangaben. Wird nicht deutsch gesprochen, antworte mit: -";

/** Gemini chép lời cả bài. Thiếu quá nhiều khúc (hết lượt) → null: ba tai kia vẫn bỏ phiếu được. Giờ chỉ gần đúng (theo khúc). */
export async function geminiListen(cut: CutClip, dir: string, duration: number, silences: Silence[], title: string): Promise<Segment[] | null> {
  const clips = planClips(duration, silences);
  const out: (Segment | null)[] = clips.map(() => null);
  let failed = 0;
  await each(clips, async ([start, end], i) => {
    if (failed > 3 && failed > clips.length / 4) return;
    try {
      const file = path.join(dir, `ear${i}.mp3`);
      await cut(start, end, file);
      const text = (await ask((await readFile(file)).toString("base64"), HEAR(title), false, true)).replace(/\s+/g, " ").trim();
      if (/\p{L}/u.test(text)) out[i] = { start, end, text };
    } catch (e) {
      failed++;
      console.error(`[polish] Gemini không nghe được ${start.toFixed(0)}–${end.toFixed(0)}s:`, (e as Error).message.slice(0, 200));
    }
  });
  return failed > clips.length / 4 ? null : out.filter((s): s is Segment => !!s);
}

const JUDGE = (title: string) =>
  `Du hörst einen Ausschnitt aus dem deutschen Video „${title}“. Mehrere Spracherkenner sind sich an einzelnen Stellen uneinig. ` +
  "Höre genau hin und wähle für jede Stelle die Option, die tatsächlich gesprochen wird.\n" +
  "- vor / nach: Text direkt davor und danach. optionen: nummerierte Lesarten.\n" +
  "- Entscheide nach dem, was du HÖRST; der Sinn im Zusammenhang und echte deutsche Wörter helfen nur, wenn es undeutlich ist.\n" +
  "- Passt keine Option oder ist es nicht zu verstehen: 0.\n" +
  'Antworte nur mit JSON: {"items":[{"id":1,"wahl":2}]} — ein Eintrag je Stelle.\n';

/** Trọng tài nghe lại: trả số thứ tự phương án (0 = không rõ), null = không hỏi được */
export async function geminiJudge(cut: CutClip, dir: string, questions: Question[], title: string): Promise<(number | null)[]> {
  const answers: (number | null)[] = questions.map(() => null);
  // Các chỗ gần nhau nghe chung một đoạn
  const groups: number[][] = [];
  questions.forEach((q, i) => {
    const g = groups[groups.length - 1];
    if (g && g.length < JUDGE_BATCH && q.to - questions[g[0]].from <= 30) g.push(i);
    else groups.push([i]);
  });
  let failed = 0;
  await each(groups, async (g, n) => {
    if (failed > 5) return;
    const from = Math.max(0, Math.min(...g.map((i) => questions[i].from)) - 3);
    const to = Math.max(...g.map((i) => questions[i].to)) + 3;
    try {
      const file = path.join(dir, `judge${n}.mp3`);
      await cut(from, to, file);
      const stellen = g.map((i, k) => ({ id: k + 1, vor: questions[i].before, optionen: Object.fromEntries(questions[i].options.map((o, j) => [j + 1, o || "(nichts)"])), nach: questions[i].after }));
      const raw = await ask((await readFile(file)).toString("base64"), JUDGE(title) + JSON.stringify({ stellen }), true);
      const items = (JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as { items?: { id?: unknown; wahl?: unknown }[] }).items ?? [];
      for (const x of items) {
        const i = g[Number(x.id) - 1];
        const pick = Number(x.wahl);
        if (i !== undefined && Number.isInteger(pick) && pick >= 0 && pick <= questions[i].options.length) answers[i] = pick;
      }
    } catch (e) {
      failed++;
      console.error("[polish] Gemini không phân xử được:", (e as Error).message.slice(0, 200));
    }
  });
  return answers;
}

const READ =
  "Mehrere Spracherkenner haben dieselbe deutsche Aufnahme verschriftet und sind sich an einzelnen Stellen uneinig. Wähle für jede Stelle die Option, " +
  "die im Zusammenhang richtiges, sinnvolles gesprochenes Deutsch ergibt.\n" +
  "- vor / nach: Text direkt davor und danach. optionen: nummerierte Lesarten.\n" +
  "- Umgangssprache und unfertige Sätze sind kein Fehler. Kein deutsches Wort oder sinnlos im Zusammenhang: nicht wählen.\n" +
  "- Sind mehrere Optionen gleich gut oder keine sinnvoll: 0.\n" +
  'Antworte nur mit JSON: {"items":[{"id":1,"wahl":2}]} — ein Eintrag je Stelle.';
type Read = { items: { id: number; wahl: number }[] };
const isRead = (d: unknown): d is Read => Array.isArray((d as Read | null)?.items) && (d as Read).items.every((x) => Number.isInteger(x?.id) && Number.isInteger(x?.wahl));

/** Không nghe lại được (Gemini hết lượt) → Groq chỉ đọc chữ và xét nghĩa (bản 20b trước: lượt của 120b để dành cho tra từ). Cùng cách trả lời như geminiJudge */
export async function textJudge(questions: Question[], title: string): Promise<(number | null)[]> {
  const answers: (number | null)[] = questions.map(() => null);
  const starts = Array.from({ length: Math.ceil(questions.length / 15) }, (_, i) => i * 15);
  await each(starts, async (at) => {
    const list = questions.slice(at, at + 15);
    const stellen = list.map((q, k) => ({ id: k + 1, vor: q.before, optionen: Object.fromEntries(q.options.map((o, j) => [j + 1, o || "(nichts)"])), nach: q.after }));
    try {
      const r = await chatJson(READ, { titel: title, stellen }, isRead, { providersList: nextChatJsonProviders(), timeoutMs: 45_000 });
      for (const x of r.items) if (list[x.id - 1] && x.wahl >= 0 && x.wahl <= list[x.id - 1].options.length) answers[at + x.id - 1] = x.wahl;
    } catch (e) {
      console.error("[polish] không xét nghĩa được:", (e as Error).message.slice(0, 200));
    }
  });
  return answers;
}

/** Nghe lại trước, chỗ nào không nghe được thì xét nghĩa */
export async function judgeSpots(cut: CutClip, dir: string, questions: Question[], title: string): Promise<(number | null)[]> {
  const heard = geminiEarEnabled() ? await geminiJudge(cut, dir, questions, title) : questions.map(() => null);
  const rest = questions.map((_, i) => i).filter((i) => heard[i] === null);
  if (rest.length) {
    const read = await textJudge(rest.map((i) => questions[i]), title);
    rest.forEach((i, k) => (heard[i] = read[k]));
  }
  return heard;
}
