/**
 * Khẩu hình theo phiên âm IPA tiếng Đức: tách IPA thành từng âm → mỗi âm 1–2 dáng miệng → dáng miệng tại từng thời điểm.
 * Thuần tính toán (không DOM). Hình vẽ: components/MouthSim.tsx. Test: npm run test:mouth
 */

/** Lưỡi, hàm, ngạc mềm nhìn nghiêng (mặt cắt giữa đầu, mặt quay sang trái) */
export type Side = {
  tx: number; // đầu lưỡi
  ty: number;
  // Khoảng cách từ mặt lưỡi tới vòm miệng tại 5 chỗ TONGUE_X, từ trước ra sau (0 = chạm)
  c0: number;
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  root: number; // x của gốc lưỡi: càng lớn càng lùi sát thành họng
  jaw: number; // hàm dưới hạ
  velum: number; // ngạc mềm: 0 nâng, đóng đường mũi … 1 hạ, hơi ra mũi
};

/** Một dáng miệng. Các số nhìn thẳng: đơn vị SVG, mốc 0 = đường khép môi */
export type Shape = Side & {
  w: number; // nửa bề ngang khe miệng
  up: number; // môi trên nhấc lên
  low: number; // môi dưới hạ xuống
  corner: number; // bề dày môi ở hai mép: càng lớn môi càng chu tròn
  lip: number; // độ dày môi (mím chặt thì < 1)
  gap: number; // khoảng hở hai hàm răng
  tongue: number; // lưỡi: 0 nằm thấp … 1 nâng sát vòm
  tip: number; // đầu lưỡi nhọn, chạm sau răng trên (l, n, t, d)
  bite: number; // răng trên chạm môi dưới (f, v)
};

/** Đường vòm miệng nhìn nghiêng: từ chân răng trên ra ngạc mềm */
export const PALATE: [number, number][] = [
  [122, 136], [138, 120], [150, 110], [170, 99], [200, 91], [230, 91], [262, 99], [290, 110], [318, 114],
];
export const TONGUE_X = [150, 180, 215, 250, 285];

export function palateY(x: number): number {
  const i = Math.max(1, PALATE.findIndex(([px]) => px >= x));
  const [x0, y0] = PALATE[i - 1];
  const [x1, y1] = PALATE[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

const side = (tx: number, ty: number, c: [number, number, number, number, number], root: number, jaw: number, velum = 0): Side => ({
  tx, ty, c0: c[0], c1: c[1], c2: c[2], c3: c[3], c4: c[4], root, jaw, velum,
});

const T_A = side(128, 184, [74, 78, 76, 68, 60], 302, 24);
const T_E_OPEN = side(126, 172, [50, 45, 46, 52, 60], 288, 14);
const T_E = side(126, 163, [34, 25, 27, 40, 56], 280, 7);
const T_I = side(126, 160, [26, 12, 13, 30, 54], 274, 3);
const T_I_SHORT = side(126, 163, [36, 25, 26, 38, 54], 280, 6);
const T_SCHWA = side(126, 168, [50, 50, 47, 46, 52], 290, 8);
const T_A_WEAK = side(127, 176, [62, 64, 60, 55, 54], 296, 14);
const T_O = side(138, 174, [64, 56, 40, 27, 28], 294, 8);
const T_O_OPEN = side(136, 180, [73, 68, 54, 40, 36], 300, 16);
const T_U = side(140, 170, [60, 46, 27, 13, 20], 288, 4);
const T_U_SHORT = side(138, 172, [62, 51, 34, 22, 27], 291, 6);
const T_TIP = side(136, 123, [13, 32, 42, 46, 52], 288, 5);
const T_L = side(136, 123, [20, 44, 52, 50, 50], 292, 7);
const T_S = side(131, 134, [10, 24, 36, 44, 52], 286, 1);
const T_SCH = side(138, 137, [14, 11, 23, 38, 50], 284, 1);
const T_ICH = side(126, 160, [26, 7, 8, 28, 54], 274, 4);
const T_ACH = side(134, 172, [62, 50, 30, 7, 14], 292, 9);
const T_K = side(132, 170, [60, 44, 18, 0, 12], 288, 6);
const T_NG = side(132, 170, [60, 44, 16, 0, 36], 288, 6, 1);
const T_R = side(128, 168, [58, 54, 44, 25, 6], 301, 8);

export const REST: Shape = { w: 54, up: 0, low: 0, corner: 5, lip: 1, gap: 4, tongue: 0.3, tip: 0, bite: 0, ...T_SCHWA, jaw: 2, velum: 1 };
const s = (p: Partial<Shape>): Shape => ({ ...REST, velum: 0, ...p });

const A = s({ ...T_A, w: 48, up: 10, low: 44, gap: 35, tongue: 0 });
const E_OPEN = s({ ...T_E_OPEN, w: 56, up: 9, low: 28, gap: 20, tongue: 0.3 });
const E_LONG = s({ ...T_E, w: 62, up: 8, low: 16, gap: 10, tongue: 0.6 });
const I_LONG = s({ ...T_I, w: 68, up: 8, low: 10, gap: 4, tongue: 0.9, lip: 0.9 });
const I_SHORT = s({ ...T_I_SHORT, w: 59, up: 8, low: 15, gap: 8, tongue: 0.7 });
const SCHWA = s({ ...T_SCHWA, w: 48, up: 6, low: 15, gap: 10, tongue: 0.35 });
const A_WEAK = s({ ...T_A_WEAK, w: 48, up: 7, low: 24, gap: 18, tongue: 0.1 });
const O_LONG = s({ ...T_O, w: 19, up: 10, low: 16, corner: 17, lip: 1.15, gap: 14, tongue: 0 });
const O_OPEN = s({ ...T_O_OPEN, w: 28, up: 12, low: 29, corner: 13, lip: 1.1, gap: 24, tongue: 0 });
const U_LONG = s({ ...T_U, w: 10, up: 6, low: 8, corner: 22, lip: 1.25, gap: 8, tongue: 0 });
const U_SHORT = s({ ...T_U_SHORT, w: 17, up: 8, low: 13, corner: 17, lip: 1.15, gap: 11, tongue: 0 });
const CLOSED = s({ w: 53, lip: 0.72, gap: 3 });
const TEETH_LIP = s({ w: 54, up: 9, low: 1, lip: 0.85, gap: 7, bite: 1 });
const TIP = s({ ...T_TIP, w: 53, up: 8, low: 15, gap: 9, tongue: 0.9, tip: 1 });
const HISS = s({ ...T_S, w: 60, up: 8, low: 9, gap: 1, tongue: 0.5 });
const SCH = s({ ...T_SCH, w: 27, up: 13, low: 14, corner: 16, lip: 1.15, gap: 1, tongue: 0.5 });
const BACK = s({ ...T_K, w: 50, up: 7, low: 16, gap: 11, tongue: 0.2 });

type Def = {
  shapes: Shape[];
  dur: number; // độ dài tương đối
  tip: string;
  vowel?: boolean;
  /** Môi "tự do" 0…1: mượn dáng môi của nguyên âm bên cạnh (vd. "z" trong Zug đã chu môi sẵn cho u) */
  free?: number;
};

const PHONES: Record<string, Def> = {
  "aɪ": { shapes: [A, I_SHORT], dur: 1.8, vowel: true, tip: "Há to như a rồi khép dần, kéo môi sang hai bên — gần như “ai”." },
  "aʊ": { shapes: [A, U_SHORT], dur: 1.8, vowel: true, tip: "Há to như a rồi chu tròn môi lại — gần như “ao”." },
  "ɔʏ": { shapes: [O_OPEN, s({ ...I_SHORT, w: 38, corner: 10 })], dur: 1.8, vowel: true, tip: "Môi tròn như “o” rồi khép dần về phía i — gần như “oi”." },
  a: { shapes: [A], dur: 1, vowel: true, tip: "Hạ hàm, há to, lưỡi nằm thấp, môi thả lỏng." },
  ɛ: { shapes: [E_OPEN], dur: 1, vowel: true, tip: "Mở miệng vừa, như “e” tiếng Việt." },
  e: { shapes: [E_LONG], dur: 1, vowel: true, tip: "Như “ê” nhưng căng hơn: miệng hẹp, hai mép kéo sang bên." },
  i: { shapes: [I_LONG], dur: 1, vowel: true, tip: "Kéo hai mép sang ngang như đang cười, hai hàm gần khít." },
  ɪ: { shapes: [I_SHORT], dur: 0.9, vowel: true, tip: "i ngắn: thả lỏng hơn i dài, miệng hé rộng hơn một chút, đọc nhanh." },
  ə: { shapes: [SCHWA], dur: 0.7, vowel: true, tip: "Âm lướt, như “ơ” rất ngắn và nhẹ. Miệng hé, thả lỏng." },
  ɐ: { shapes: [A_WEAK], dur: 0.8, vowel: true, tip: "Đuôi -er: đọc như “ơ/a” nhẹ, miệng hé, không cuốn lưỡi thành r." },
  o: { shapes: [O_LONG], dur: 1, vowel: true, tip: "Như “ô”: môi chu tròn, khe miệng nhỏ." },
  ɔ: { shapes: [O_OPEN], dur: 1, vowel: true, tip: "Như “o”: môi tròn nhưng mở rộng, đọc ngắn." },
  u: { shapes: [U_LONG], dur: 1, vowel: true, tip: "Như “u”: môi chu hẳn ra trước, khe miệng thật nhỏ." },
  ʊ: { shapes: [U_SHORT], dur: 0.9, vowel: true, tip: "u ngắn: môi tròn nhưng lỏng hơn u dài." },
  y: { shapes: [s({ ...U_LONG, ...T_I, tongue: 0.9 })], dur: 1, vowel: true, tip: "ü: đọc “i” và giữ yên lưỡi, rồi chu môi tròn như “u”." },
  ʏ: { shapes: [s({ ...U_SHORT, ...T_I_SHORT, tongue: 0.7 })], dur: 0.9, vowel: true, tip: "ü ngắn: lưỡi như i ngắn, môi tròn lỏng, đọc nhanh." },
  ø: { shapes: [s({ ...O_LONG, ...T_E, tongue: 0.6 })], dur: 1, vowel: true, tip: "ö: đọc “ê” và giữ yên lưỡi, rồi chu môi tròn như “ô”." },
  œ: { shapes: [s({ ...O_OPEN, ...T_E_OPEN, tongue: 0.4 })], dur: 1, vowel: true, tip: "ö ngắn: lưỡi như “e”, môi tròn và mở rộng." },
  pf: { shapes: [CLOSED, TEETH_LIP], dur: 1.3, tip: "Mím môi như p rồi bật ngay sang f, liền một hơi." },
  ts: { shapes: [s({ ...HISS, ...T_TIP, jaw: 1 }), HISS], dur: 1.2, free: 0.45, tip: "Chữ z: đầu lưỡi chặn sau răng rồi xì mạnh ra “ts”. Hai hàm khít." },
  "tʃ": { shapes: [s({ ...SCH, ...T_TIP, jaw: 1 }), SCH], dur: 1.3, tip: "t + sch liền nhau: chu môi, lưỡi chặn rồi bật hơi mạnh." },
  "dʒ": { shapes: [s({ ...SCH, ...T_TIP, jaw: 1 }), SCH], dur: 1.2, tip: "Như tsch nhưng rung cổ họng." },
  m: { shapes: [s({ ...CLOSED, velum: 1 })], dur: 0.8, tip: "Mím hai môi, hơi ra mũi." },
  b: { shapes: [CLOSED], dur: 0.7, tip: "Mím hai môi rồi mở ra, bật nhẹ." },
  p: { shapes: [CLOSED], dur: 0.8, tip: "Mím chặt hai môi rồi bật hơi mạnh." },
  f: { shapes: [TEETH_LIP], dur: 1, tip: "Răng trên chạm nhẹ môi dưới, thổi hơi qua khe." },
  v: { shapes: [TEETH_LIP], dur: 0.8, tip: "Chữ w: răng trên chạm môi dưới, có rung cổ họng." },
  s: { shapes: [HISS], dur: 1, free: 0.45, tip: "Hai hàm gần khít, hơi xì qua khe răng." },
  z: { shapes: [HISS], dur: 0.8, free: 0.45, tip: "Dáng miệng như s nhưng rung cổ họng." },
  ʃ: { shapes: [SCH], dur: 1.1, tip: "sch: chu môi ra trước, hai hàm khít, xì hơi dày hơn s." },
  ʒ: { shapes: [SCH], dur: 1, tip: "Như sch nhưng rung cổ họng." },
  ç: { shapes: [s({ ...I_SHORT, ...T_ICH, w: 63, low: 13, gap: 6, tongue: 0.95 })], dur: 1.1, free: 0.25, tip: "ch nhẹ (ich): giữ miệng như đọc “i”, thổi hơi qua khe giữa lưỡi và vòm. Không chu môi." },
  x: { shapes: [s({ ...BACK, ...T_ACH })], dur: 1.1, free: 0.75, tip: "ch nặng (ach): gần như “kh”, hơi cọ ở cuống lưỡi, môi giữ như nguyên âm trước." },
  j: { shapes: [I_LONG], dur: 0.6, free: 0.3, tip: "Bắt đầu từ i rồi lướt nhanh sang âm sau." },
  t: { shapes: [TIP], dur: 0.7, free: 0.5, tip: "Đầu lưỡi chạm lợi sau răng trên rồi bật hơi mạnh." },
  d: { shapes: [TIP], dur: 0.7, free: 0.5, tip: "Đầu lưỡi chạm lợi sau răng trên, bật nhẹ." },
  n: { shapes: [s({ ...TIP, velum: 1 })], dur: 0.8, free: 0.5, tip: "Đầu lưỡi áp lợi sau răng trên, hơi ra mũi." },
  l: { shapes: [s({ ...TIP, ...T_L, low: 19, gap: 13 })], dur: 0.8, free: 0.4, tip: "Đầu lưỡi áp lợi sau răng trên, hơi thoát hai bên lưỡi. Cuối từ vẫn phải giữ lưỡi." },
  k: { shapes: [BACK], dur: 0.7, free: 0.75, tip: "Cuống lưỡi chặn phía sau rồi bật hơi mạnh." },
  g: { shapes: [BACK], dur: 0.7, free: 0.75, tip: "Cuống lưỡi chặn phía sau, bật nhẹ." },
  ŋ: { shapes: [s({ ...BACK, ...T_NG })], dur: 0.9, free: 0.6, tip: "Như “ng”: cuống lưỡi nâng lên, hơi ra mũi. Không đọc thêm g." },
  ʁ: { shapes: [s({ ...BACK, ...T_R })], dur: 0.8, free: 0.7, tip: "r Đức: cọ nhẹ ở cuống họng như lúc súc miệng, đầu lưỡi nằm yên." },
  h: { shapes: [BACK], dur: 0.6, free: 1, tip: "Chỉ thở hơi ra, miệng đã sẵn dáng của nguyên âm sau." },
};

/** Cách viết khác của cùng một âm → ký hiệu dùng ở trên */
const ALIAS: [RegExp, string][] = [
  [/a[ɪie](?!ː)/g, "aɪ"],
  [/a[ʊuo](?!ː)/g, "aʊ"],
  [/ɔ[ʏɪiyø]/g, "ɔʏ"],
  [/[rʀɾɹ]/g, "ʁ"],
  [/χ/g, "x"],
  [/ɡ/g, "g"],
  [/[ɑɒ]/g, "a"],
  [/w/g, "v"],
  // Từ mượn: âm gần nhất
  [/ɱ/g, "m"],
  [/ɫ/g, "l"],
  [/ʌ/g, "a"],
  [/æ/g, "ɛ"],
  [/ɜ/g, "œ"],
  [/θ/g, "s"],
  [/ð/g, "z"],
];

export type Phone = {
  ipa: string;
  shapes: Shape[];
  dur: number;
  tip: string;
  voiced: boolean; // dây thanh rung
  nasal: boolean; // hơi ra mũi
};

const VOICELESS = new Set(["pf", "ts", "tʃ", "p", "f", "s", "ʃ", "ç", "x", "t", "k", "h"]);
/** Âm làm bằng môi: lưỡi rảnh, chuẩn bị sẵn cho nguyên âm bên cạnh */
const LABIAL = new Set(["m", "b", "p", "f", "v", "pf"]);

const KEYS = Object.keys(PHONES).sort((a, b) => b.length - a.length);
const LIPS = ["w", "up", "low", "corner", "lip"] as const;
const TONGUE = ["tx", "ty", "c0", "c1", "c2", "c3", "c4", "root"] as const;

export function mix(a: Shape, b: Shape, t: number): Shape {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Shape)[]) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/** "/ˈʃtʁaːsə/" → [ʃ, t, ʁ, aː, s, ə]. Ký hiệu lạ thì bỏ qua. */
export function parseIpa(ipa: string): Phone[] {
  // "/…/, /…/" (nhiều cách đọc) → lấy cách đầu. Bỏ dấu phụ; ç có thể viết tách dấu → gộp bằng NFC.
  // Giữ dấu trọng âm / tách âm tiết tới lúc tách âm (ở đó ký hiệu lạ bị bỏ qua): "naˈiːf" là a + i, không phải âm đôi "ai"
  let str = (ipa.split("/").find((x) => x.trim()) ?? "").normalize("NFC").replace(/[\u0300-\u036f]/g, "").replace(/:/g, "ː");
  for (const [from, to] of ALIAS) str = str.replace(from, to);

  const found: { key: string; long: boolean }[] = [];
  for (let i = 0; i < str.length; ) {
    const key = KEYS.find((k) => str.startsWith(k, i));
    if (!key) {
      i++;
      continue;
    }
    i += key.length;
    const long = str[i] === "ː";
    if (long) i++;
    found.push({ key, long });
  }

  return found.map(({ key, long }, i) => {
    const def = PHONES[key];
    let shapes = def.shapes;
    if (def.free || LABIAL.has(key)) {
      // Phụ âm mượn dáng môi của nguyên âm liền sau, không có thì liền trước. Riêng x luôn theo nguyên âm trước.
      const next = found.slice(i + 1).find((p) => PHONES[p.key].vowel);
      const prev = found.slice(0, i).findLast((p) => PHONES[p.key].vowel);
      const useNext = key !== "x" && next;
      const near = useNext ? PHONES[next.key].shapes[0] : prev && PHONES[prev.key].shapes.at(-1);
      if (near) {
        const free = def.free ?? 0;
        shapes = shapes.map((sh) => {
          if (key === "h") return near;
          const lips = mix(sh, near, free);
          const out = { ...sh };
          for (const k of LIPS) out[k] = lips[k];
          // Hàm hạ theo môi; riêng s, z, ts răng luôn khít
          if (sh.gap > 2) {
            out.gap = lips.gap;
            out.jaw = lips.jaw;
          }
          if (LABIAL.has(key)) for (const k of TONGUE) out[k] = sh[k] + (near[k] - sh[k]) * 0.7;
          return out;
        });
      }
    }
    return {
      ipa: key + (long ? "ː" : ""),
      shapes,
      dur: def.dur * (long ? 1.6 : 1),
      tip: def.tip,
      voiced: !VOICELESS.has(key),
      nasal: key === "m" || key === "n" || key === "ŋ",
    };
  });
}

export const totalDur = (phones: Phone[]) => phones.reduce((n, p) => n + p.dur, 0);

const ease = (t: number) => t * t * (3 - 2 * t);
/** Phần giữa mỗi âm giữ nguyên dáng (để môi mím / răng chạm môi kịp thấy rõ), còn lại là chuyển tiếp */
const HOLD = 0.4;

/** Dáng miệng ở thời điểm p (0…1 của cả từ) và âm đang đọc; ngoài khoảng đó miệng khép */
export function mouthAt(phones: Phone[], p: number): { shape: Shape; index: number } {
  const total = totalDur(phones);
  if (!total || p < 0 || p >= 1) return { shape: REST, index: -1 };
  const t = p * total;
  let index = -1;
  let from = { t: 0, shape: REST };
  let start = 0;
  for (let i = 0; i < phones.length; i++) {
    const { shapes, dur } = phones[i];
    if (t >= start) index = i;
    const step = dur / shapes.length;
    for (let j = 0; j < shapes.length; j++) {
      const mid = start + step * (j + 0.5);
      const a = mid - (step * HOLD) / 2;
      const b = mid + (step * HOLD) / 2;
      if (t < a) {
        return { shape: mix(from.shape, shapes[j], ease((t - from.t) / (a - from.t))), index };
      }
      if (t <= b) return { shape: shapes[j], index };
      from = { t: b, shape: shapes[j] };
    }
    start += dur;
  }
  return { shape: mix(from.shape, REST, ease((t - from.t) / (total - from.t))), index };
}
