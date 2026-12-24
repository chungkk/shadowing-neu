import { useId } from "react";
import { PALATE, TONGUE_X, palateY, type Shape } from "@/lib/mouth";

type Pt = [number, number];

/** Đường cong mượt đi qua mọi điểm (Catmull-Rom → Bézier), nối tiếp từ điểm đầu */
function curve(pts: Pt[]): string {
  let d = "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const [p1, p2] = [pts[i], pts[i + 1]];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const WALL = 322; // thành họng
const HARD = PALATE.filter(([x]) => x <= 262);

/** Mặt cắt nghiêng, mặt quay sang trái: vòm miệng và răng trên đứng yên; môi, hàm dưới, lưỡi, ngạc mềm di chuyển. */
export default function MouthSide({ shape: m, voiced, label }: { shape: Shape; voiced: boolean; label: string }) {
  const id = useId();
  const j = m.jaw;
  // Môi: chu ra trước khi tròn; f / v thì môi dưới thụt vào chạm răng trên
  const out = ((m.corner - 5) / 17) * 15;
  const ux = 88 - out;
  const uy = 147 - m.up * 0.8;
  const lx = 90 - out + m.bite * 9;
  const ly = 147 + m.low * 0.8 + (9 - m.low * 0.8) * m.bite;

  const upperHead =
    `M108,8 C100,34 82,58 64,76 C58,86 62,93 74,93 L88,94 C90,104 ${ux + 5},${uy - 28} ${ux + 1},${uy - 18}` +
    ` C${ux - 5},${uy - 9} ${ux},${uy} ${ux + 9},${uy} C${ux + 15},${uy} 102,${uy - 3} 106,${uy - 8} L108,126 L122,136` +
    curve(HARD) +
    ` L262,84 L${WALL + 4},84 L${WALL + 4},8Z`;
  const lowerHead =
    `M108,${ly + 12} C104,${ly + 3} ${lx + 16},${ly} ${lx + 9},${ly} C${lx - 2},${ly} ${lx - 5},${ly + 12} ${lx + 2},${ly + 21}` +
    ` C${lx + 6},${ly + 26} 94,${ly + 28} 93,${ly + 34} C82,${ly + 48} 84,${ly + 78} 108,${ly + 86}` +
    ` C150,${ly + 94} 196,268 202,330 L300,330 L300,290 L230,262 L140,${212 + j} L122,${180 + j} L108,${180 + j}Z`;
  const cavity = `M104,${uy - 6} L110,110 L262,80 L${WALL},80 L${WALL},330 L290,330 L104,${200 + j} L104,${ly + 6}Z`;

  const c = [m.c0, m.c1, m.c2, m.c3, m.c4];
  const top: Pt[] = [
    [m.tx, m.ty],
    ...TONGUE_X.map((x, i): Pt => [x, palateY(x) + c[i]]),
    [m.root + 2, 200],
    [m.root, 245],
    [301, 298],
  ];
  // Đầu lưỡi cong lên (t, n, l…) → hở một khoảng dưới lưỡi, đầu lưỡi mảnh đi
  const lift = Math.min(1, Math.max(0, (155 - m.ty) / 32));
  const tongue =
    `M${m.tx},${m.ty}` +
    curve(top) +
    ` L240,276 C190,264 ${152 + 10 * lift},240 ${136 + 20 * lift},${204 + j} C${129 + 26 * lift},${188 + j - 22 * lift} ${m.tx - 7 + 12 * lift},${m.ty + 13 + 6 * lift} ${m.tx},${m.ty}Z`;

  // Ngạc mềm: nâng chạm thành họng (đóng mũi) ↔ hạ xuống
  const v = m.velum;
  const vx = 315 - 20 * v;
  const vy = 108 + 28 * v;
  const velum = `M256,91 Q${290 - 2 * v},${100 - 2 * v} ${vx},${vy}`;

  return (
    <svg viewBox="40 8 316 312" role="img" aria-label={label} className="block w-full bg-card">
      <path d={cavity} fill="#4a1218" />
      <path d={upperHead} fill="#f3cbae" />
      <path d={lowerHead} fill="#f3cbae" />
      <rect x={WALL} y="8" width="40" height="322" fill="#f3cbae" />
      {/* Khoang mũi, thông xuống họng ở phía sau */}
      <path d={`M78,90 C92,62 130,44 200,42 C270,40 ${WALL},56 ${WALL},92 L${WALL},120 L262,86 C236,76 190,74 160,84 C134,92 104,92 94,90Z`} fill="#8d4a45" />
      {/* Môi: tô đậm phần rìa, cắt gọn theo đường viền mặt */}
      <clipPath id={id}>
        <path d={upperHead} />
        <path d={lowerHead} />
      </clipPath>
      <g fill="#c9606a" stroke="#c9606a" strokeWidth="14" strokeLinecap="round" clipPath={`url(#${id})`}>
        <path d={`M${ux + 1},${uy - 18} C${ux - 5},${uy - 9} ${ux},${uy} ${ux + 9},${uy}`} />
        <path d={`M${lx + 9},${ly} C${lx - 2},${ly} ${lx - 5},${ly + 12} ${lx + 2},${ly + 21}`} />
      </g>
      <path d={`M122,136${curve(HARD)}`} fill="none" stroke="#b5676a" strokeWidth="3" />
      <path d={tongue} fill="#e8848c" stroke="#a93f4b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={velum} fill="none" stroke="#b5676a" strokeWidth="13" strokeLinecap="round" />
      <path d={velum} fill="none" stroke="#dd9a94" strokeWidth="9" strokeLinecap="round" />
      <g fill="#fffdf6" stroke="#a89c8a" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M107,122 L122,128 L119,152 Q115,159 111,152Z" />
        <path d={`M111,${166 + j} Q115,${159 + j} 119,${166 + j} L122,${188 + j} L108,${188 + j}Z`} />
      </g>
      {/* Dây thanh: sáng lên khi rung */}
      <path d="M303,309 L311,302 L319,309" fill="none" stroke={voiced ? "#ffd23f" : "#c79a92"} strokeWidth={voiced ? 5 : 3} strokeLinecap="round" strokeLinejoin="round" />
      <g fontSize="15" fontWeight="600" textAnchor="middle">
        <text x="190" y="64" fill="#fff">Mũi</text>
        <text x="225" y="232" fill="#4a1218">Lưỡi</text>
        <text x="292" y="313" fill="#4a1218" textAnchor="end">Dây thanh</text>
      </g>
    </svg>
  );
}
