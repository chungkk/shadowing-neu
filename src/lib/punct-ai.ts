import "server-only";
import { geminiFallbackProviders, isProviderCoolingDown, nextChatJsonProviders, type LlmProvider } from "./ai-providers";
import type { Repunctuate } from "./punct-vote";
import { chatJson } from "./translate";

/** AI đọc lại dấu câu ở các đoạn câu bị gãy (lib/punct-vote.ts kiểm lại: đổi từ nào là bỏ cả đoạn). Chỉ gửi chữ của bài học. */
const BATCH = 6;
const PARALLEL = 3;
const WAITS = [10, 20, 40]; // giây: Gemini miễn phí hay quá tải; Groq bản nhỏ sửa được ít hơn nên chờ Gemini trước

const PROMPT =
  "Du korrigierst NUR Satzzeichen und Groß-/Kleinschreibung in Transkripten gesprochener deutscher Videos. Punkte stehen oft an falscher Stelle, " +
  "sodass ein Satz in Bruchstücke zerfällt.\n" +
  "- text = Transkript; gehoert = wie andere Spracherkenner dieselbe Stelle geschrieben haben (nur Hinweis, Wörter können dort abweichen).\n" +
  "- Prüfe jeden Punkt: Steht davor ein vollständiger Satz? Wenn nicht und die Teile gehören zusammen, ersetze ihn durch Komma, … oder nichts. " +
  "Ein Nebensatz (dass, weil, damit …) gehört an seinen Hauptsatz. Fehlt zwischen zwei vollständigen Sätzen der Punkt, setze ihn.\n" +
  "- Beispiel: „Weil ich halt Mein Bruder. Mein Bruder ist. Einfach krank. Dass er das geschafft hat.“ → " +
  "„Weil ich halt … mein Bruder, mein Bruder ist einfach krank, dass er das geschafft hat.“\n" +
  "- Bewusst kurze Sätze („So der Plan.“) lassen. Stimmt alles, text unverändert zurückgeben.\n" +
  "- Wörter NIE ändern, ergänzen, löschen oder umstellen.\n" +
  'Antworte nur mit JSON: {"items":[{"id":1,"text":"…"}]} — ein Eintrag je Stelle.';

type Answer = { items: { id: number; text: string }[] };
const isAnswer = (d: unknown): d is Answer => Array.isArray((d as Answer | null)?.items) && (d as Answer).items.every((x) => Number.isInteger(x?.id) && typeof x?.text === "string");

async function ask(input: object): Promise<Answer> {
  const call = (providersList: LlmProvider[]) => chatJson(PROMPT, input, isAnswer, { providersList, timeoutMs: 60_000 });
  for (let i = 0; geminiFallbackProviders().length; i++) {
    const ready = geminiFallbackProviders().filter((p) => !isProviderCoolingDown(p));
    try {
      if (ready.length) return await call(ready);
    } catch {
      // chatJson đã ghi lỗi
    }
    if (i >= WAITS.length) break;
    await new Promise((r) => setTimeout(r, WAITS[i] * 1000)); // việc nền: chờ được
  }
  return call(nextChatJsonProviders());
}

export const repunctuate =
  (title: string): Repunctuate =>
  async (list) => {
    const out: (string | null)[] = list.map(() => null);
    let next = 0;
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        while (next < list.length) {
          const at = next;
          next += BATCH;
          const part = list.slice(at, at + BATCH);
          try {
            const r = await ask({ titel: title, stellen: part.map((p, k) => ({ id: k + 1, text: p.text, gehoert: p.heard })) });
            for (const x of r.items) if (part[x.id - 1]) out[at + x.id - 1] = x.text;
          } catch (e) {
            console.error("[polish] không đọc lại được dấu câu:", (e as Error).message.slice(0, 200));
          }
        }
      }),
    );
    return out;
  };
