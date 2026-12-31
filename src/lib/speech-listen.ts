import { compareSpeech, speechPassed } from "./speech-check";

/** Một "tai": nghe bản ghi → chữ. null = chưa cấu hình */
export type Ear = (() => Promise<string>) | null;

/**
 * Nghe bản ghi chấm nói bằng TinyASR (tại chỗ) và Whisper (dịch vụ ngoài, có hạn mức).
 * - Biết câu gốc: TinyASR trước; đạt → xong ngay. Chưa đạt → hỏi thêm Whisper, lấy bản khớp câu gốc hơn (giọng người học khó nghe,
 *   không để model nhỏ chấm oan).
 * - Không biết câu gốc (app bản cũ): Whisper trước như xưa, TinyASR đỡ khi Whisper lỗi / hết hạn mức.
 * Cả hai đều lỗi → ném lỗi cuối.
 */
export async function listenSpeech(target: string, tiny: Ear, whisper: Ear): Promise<string> {
  let failure: unknown = new Error("Chưa có bộ nhận dạng giọng nói");
  const hear = async (ear: Ear) => {
    if (!ear) return null;
    try {
      return await ear();
    } catch (e) {
      console.error("[speech]", (e as Error).message);
      failure = e;
      return null;
    }
  };

  if (!target) {
    const text = (await hear(whisper)) ?? (await hear(tiny));
    if (text === null) throw failure;
    return text;
  }

  const first = await hear(tiny);
  const a = first === null ? null : compareSpeech(target, first);
  if (a && speechPassed(a)) return a.heard;
  const second = await hear(whisper);
  if (second === null) {
    if (first === null) throw failure;
    return first;
  }
  if (!a) return second;
  const b = compareSpeech(target, second);
  return speechPassed(b) || b.score >= a.score ? second : a.heard;
}
