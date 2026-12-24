/** Kết quả trang Sức khoẻ AI — phần thuần (kiểu dữ liệu + cách quy ra trạng thái), dùng ở server, web và app */

/** ok = chạy · limited = tạm hết lượt, tự hồi · bad = hỏng, cần xử lý */
export type ProbeState = "ok" | "limited" | "bad";
export type HealthProbe = { n: number; state: ProbeState; note: string; ms: number };
export type HealthGroup = { id: string; name: string; model: string; probes: HealthProbe[] };
/** ok = nguồn chính chạy · weak = chỉ còn nguồn dự phòng, hoặc nguồn chính còn dưới nửa · down = không chạy · off = chưa cấu hình */
export type FeatureState = "ok" | "weak" | "down" | "off";
export type HealthFeature = { id: string; name: string; state: FeatureState; note: string };
export type HealthReport = { at: number; tookMs: number; features: HealthFeature[]; groups: HealthGroup[] };

type FeatureDef = { id: string; name: string; main: string[]; backup?: string[]; needs?: string[] };

/** main: nguồn dùng trước · backup: chỉ dùng khi main hỏng · needs: bắt buộc phải chạy kèm. Khớp thứ tự gọi trong lib/ai-providers.ts */
const FEATURES: FeatureDef[] = [
  { id: "translate", name: "Dịch câu phụ đề", main: ["gemini"], backup: ["groqLarge", "groqSmall"] },
  { id: "punctuate", name: "Thêm dấu câu", main: ["groqSmall"], backup: ["gemini", "groqLarge"] },
  { id: "dictionary", name: "Tra từ điển", main: ["groqLarge"], backup: ["groqSmall", "gemini"] },
  { id: "practice", name: "Luyện câu & trợ lý", main: ["groqLarge"], backup: ["groqSmall"] },
  { id: "letters", name: "Đọc thư từ ảnh / PDF", main: ["openai"] },
  { id: "whisper", name: "Nghe audio ra chữ (Whisper)", main: ["whisper"] },
  { id: "tts", name: "Giọng đọc tiếng Đức", main: ["elevenlabs", "openaiTts"] },
  { id: "align", name: "Canh chữ khớp tiếng", main: ["align"] },
  { id: "dub", name: "Thuyết minh YouTube", main: ["groqLarge"], backup: ["gemini"], needs: ["dub"] },
];

/** Trạng thái chung cho dòng đầu trang: có gì chưa ổn thì không được nói "mọi chức năng đang chạy" */
export function overallHealth(features: HealthFeature[], alignFailed: number): { state: FeatureState; kind: "down" | "weak" | "align" | "off" | "ok"; n: number } {
  const count = (s: FeatureState) => features.filter((f) => f.state === s).length;
  if (count("down")) return { state: "down", kind: "down", n: count("down") };
  if (count("weak")) return { state: "weak", kind: "weak", n: count("weak") };
  if (alignFailed) return { state: "weak", kind: "align", n: alignFailed };
  if (count("off")) return { state: "off", kind: "off", n: count("off") };
  return { state: "ok", kind: "ok", n: 0 };
}

export function summarize(groups: HealthGroup[]): HealthFeature[] {
  // Whisper có 1 nhóm cho mỗi model: "whisper:<model>"
  const pick = (ids: string[] = []) => ids.flatMap((id) => groups.filter((g) => g.probes.length && (g.id === id || g.id.startsWith(`${id}:`))));
  const okOf = (g: HealthGroup) => g.probes.filter((p) => p.state === "ok").length;
  const label = (g: HealthGroup) => (g.probes.length > 1 ? `${g.name} ${okOf(g)}/${g.probes.length} key` : g.name);
  return FEATURES.map(({ id, name, main, backup, needs = [] }) => {
    const out = (state: FeatureState, note: string): HealthFeature => ({ id, name, state, note });
    const m = pick(main);
    const b = pick(backup);
    const n = pick(needs);
    if ((!m.length && !b.length) || n.length < needs.length) return out("off", "Chưa cấu hình trên server");
    const broken = n.find((g) => !okOf(g));
    if (broken) return out("down", `${broken.name}: ${broken.probes[0].note}`);
    const alive = m.filter(okOf);
    const using = [...m, ...b].filter(okOf).map(label).join(" · ");
    if (alive.length) {
      const total = m.reduce((a, g) => a + g.probes.length, 0);
      const ok = m.reduce((a, g) => a + okOf(g), 0);
      const dead = m.find((g) => !okOf(g));
      if (dead) return out("weak", `${dead.name} đang hỏng, còn chạy: ${using}`);
      return ok * 2 < total ? out("weak", `Nguồn chính còn ít: ${using}`) : out("ok", using);
    }
    if (using) return out("weak", `Đang chạy bằng dự phòng: ${using}`);
    const first = [...m, ...b][0];
    return out("down", `${first.name}: ${first.probes[0].note}`);
  });
}
