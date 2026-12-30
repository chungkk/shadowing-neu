import "server-only";
import { lessonBackgroundProviders, nextChatJsonProviders } from "./ai-providers";
import type { Segment } from "./subtitles";
import { applyChoices, bare, findConflicts, isCut, leaning, norm, soundsLike, votes, withinLine, wordsOf, type Conflict } from "./sub-compare";
import { chatJson } from "./translate";

/**
 * Sửa chữ Whisper nghe sai bằng một phụ đề khác của cùng audio (bản tự động YouTube, bản kênh đăng, file tải lên).
 * So từng từ → chỗ nào hai bên khác nhau thì phân xử, theo thứ tự:
 *   1. Lượt nghe thứ hai (model Whisper còn lại) nghe giống phụ đề kia → 2 / 3 → sửa.
 *   2. Whisper viết cụt chữ ("Repr" ↔ "Repräsentantenhaus") hoặc chữ kia có trong tiêu đề / mô tả video (tên riêng) → sửa.
 *   3. Còn lại hỏi AI. AI chọn phụ đề kia → sửa nếu lượt nghe thứ hai cũng nghiêng về nó (`leaning`), hoặc phụ đề do NGƯỜI làm
 *      và nghe na ná. Không thì chỉ báo admin nghe lại.
 * Đo 2026-12-29 (tools/sub-compare.test.mjs giữ lại các ca thật): để AI tự chọn trên phụ đề tự động thì lợi bất cập hại
 * ("Sanovo" → "Sanofi", "Dr. Kopf" → "Kopp"); bỏ phiếu 2 / 3 thì không sửa hỏng chỗ nào.
 */
const BATCH = 20;
const PARALLEL = 3;
const CONTEXT = 14; // từ mỗi bên
const MIN_MATCH = 0.6; // khớp ít hơn → bản tham khảo không cùng audio / ngôn ngữ

/** "ears": lượt hoàn thiện chạy ngầm, nhiều máy cùng nghe (lib/lesson-polish.ts) */
export type RefKind = "auto" | "human" | "ears";
export type SubFix = { time: number; heard: string; now: string };
export type SubCheck = { ref: RefKind; fixes: SubFix[]; doubts: SubFix[] };
/** Lượt nghe thứ hai lưu lại để đối chiếu tiếp với file admin tải lên mà không tốn thêm lượt Whisper */
export const secondEarKey = (videoId: string) => `ear:${videoId}`;
type Pick = { conflict: Conflict; text: string[] };
type Choice = { id: number; pick: "A" | "B"; text?: string };

const SYSTEM = (kind: RefKind) =>
  "Du prüfst deutsche Untertitel. Zwei Quellen haben dieselbe Aufnahme verschriftet und unterscheiden sich an einzelnen Stellen. " +
  "Entscheide für jede Stelle, was tatsächlich gesprochen wurde.\n" +
  "- before / after: Text davor und danach. A: Spracherkennung Whisper. B: " +
  (kind === "human"
    ? "Untertitel, von Menschen geschrieben (Namen und Schreibweise zuverlässig, aber oft gekürzt oder umformuliert).\n"
    : "Spracherkennung von YouTube (hört oft richtig, schreibt Namen und Endungen aber häufig falsch).\n") +
  "- Wähle B nur, wenn A im Zusammenhang falsch ist (kein deutsches Wort, ergibt keinen Sinn, falsch geschriebener Name) und B dort klar passt.\n" +
  "- Sind beide sinnvoll oder beide falsch, wähle A. Umgangssprache, Dialekt, andere Formulierungen und unfertige Sätze sind kein Fehler.\n" +
  "- Bei B gib in text genau die Wörter von B zurück, nur mit richtiger Groß-/Kleinschreibung. Keine anderen Wörter.\n" +
  'Antworte nur mit JSON: {"items":[{"id":1,"pick":"A"},{"id":2,"pick":"B","text":"…"}]} — ein Eintrag je Stelle.';

const isChoices = (d: unknown): d is { items: Choice[] } =>
  Array.isArray((d as { items?: unknown })?.items) && (d as { items: Choice[] }).items.every((x) => Number.isInteger(x?.id) && (x.pick === "A" || x.pick === "B"));

/** AI chọn giữa hai bản, không được viết chữ mới. Lô nào lỗi thì mọi chỗ trong lô giữ chữ Whisper */
async function judge(words: string[], conflicts: Conflict[], kind: RefKind, title: string): Promise<Pick[]> {
  const batches = Array.from({ length: Math.ceil(conflicts.length / BATCH) }, (_, i) => conflicts.slice(i * BATCH, (i + 1) * BATCH));
  const picks: Pick[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, batches.length) }, async () => {
      while (next < batches.length) {
        const list = batches[next++];
        const items = list.map((c, i) => ({
          id: i + 1,
          before: words.slice(Math.max(0, c.from - CONTEXT), c.from).join(" "),
          A: c.heard.join(" "),
          B: c.alt.join(" "),
          after: words.slice(c.to, c.to + CONTEXT).join(" "),
        }));
        try {
          const r = await chatJson(SYSTEM(kind), { title, items }, isChoices, {
            providersList: [...lessonBackgroundProviders(true), ...nextChatJsonProviders("large")],
            timeoutMs: 40_000,
          });
          for (const x of r.items) {
            const c = list[x.id - 1];
            if (!c || x.pick !== "B") continue;
            const text = (x.text ?? "").split(/\s+/).filter(Boolean);
            // AI viết khác chữ của bản B → lấy đúng bản B
            picks.push({ conflict: c, text: text.map(norm).join("") === c.alt.map(norm).join("") ? text : c.alt });
          }
        } catch (e) {
          console.error("[sub-check] AI không chọn được, giữ chữ Whisper:", (e as Error).message.slice(0, 200));
        }
      }
    }),
  );
  return picks;
}

/**
 * `again`: lượt nghe thứ hai của Whisper (không có → chỉ còn luật 2 và 3). `about`: tiêu đề + mô tả video.
 * Bản tham khảo khớp quá ít → null (không đụng tới).
 */
export async function checkWithSubtitles(
  segs: Segment[],
  ref: Segment[],
  { kind, again, title = "", about = "" }: { kind: RefKind; again?: Segment[] | null; title?: string; about?: string },
): Promise<{ segments: Segment[]; check: SubCheck } | null> {
  const { conflicts, match } = findConflicts(segs, ref);
  if (match < MIN_MATCH) return null;
  const known = new Set(`${title} ${about}`.split(/\s+/).map(norm).filter((w) => w.length > 3));
  const picks: Pick[] = [];
  const rest: Conflict[] = [];
  const agreed = again ? votes(segs, conflicts, again) : new Map<Conflict, string[]>();
  for (const c of conflicts) {
    const voted = agreed.get(c);
    const named = c.alt.some((w) => known.has(norm(w))) && !c.heard.some((w) => known.has(norm(w))) && soundsLike(c);
    if (voted) picks.push({ conflict: c, text: voted });
    else if (isCut(c) || named) picks.push({ conflict: c, text: c.alt });
    else rest.push(c);
  }
  const byAi = await judge(segs.flatMap((s) => wordsOf(s).map((w) => w[1])), rest, kind, title);
  const leans = again ? leaning(segs, conflicts, again) : new Set<Conflict>();
  const sure = byAi.filter((p) => leans.has(p.conflict) || (kind === "human" && soundsLike(p.conflict)));
  const fits = withinLine(segs, conflicts);
  const chosen = [...picks, ...sure];
  const fixes = chosen.filter((p) => fits.has(p.conflict));
  const doubts = [...chosen.filter((p) => !fits.has(p.conflict)), ...byAi.filter((p) => !sure.includes(p))];
  const show = (list: Pick[]): SubFix[] =>
    list.map((p) => ({ time: p.conflict.time, heard: bare(p.conflict.heard), now: bare(p.text) })).sort((a, b) => a.time - b.time);
  return {
    segments: applyChoices(segs, fixes),
    check: { ref: kind, fixes: show(fixes), doubts: show(doubts) },
  };
}
