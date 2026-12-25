// Tách linh vật (public/mascot.svg, các bộ phận có id m-*) thành bản chuyển động:
// - Web: public/mascot-animated.svg — SVG tự chạy bằng CSS, dùng được trong <img>
// - Web: public/mascot-loading.svg — dáng riêng lúc tải trang: phóng lưỡi bắt chữ Ä, Ö, ß rồi nhai
// - App: assets/images/mascot-parts/*.png — mỗi bộ phận 1 lớp, ghép lại và cho chạy trong <AnimatedMascot>
// - App: assets/images/mascot-loading/*.png — các lớp của dáng đang tải, dùng trong <LoadingMascot>
// Chạy: node mobile/scripts/make-mascot.mjs (từ thư mục gốc repo, cần sharp của web)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.cwd(), "package.json"));
const sharp = require("sharp");
const SOURCE = await readFile(path.join(process.cwd(), "public", "mascot.svg"), "utf8");
const PARTS_OUT = path.join(process.cwd(), "mobile", "assets", "images", "mascot-parts");
const PART_SIZE = 176;

// Tâm xoay ghi theo toạ độ trong nhóm vẽ của linh vật (trước transform của nhóm đó)
const STYLE = `<style>
#m-bar-1, #m-bar-2, #m-bar-3, #m-eye-l, #m-eye-r { transform-box: fill-box; transform-origin: center; }
#m-bar-1 { animation: m-bar 1.1s ease-in-out infinite; }
#m-bar-2 { animation: m-bar 1.1s ease-in-out -0.35s infinite; }
#m-bar-3 { animation: m-bar 1.1s ease-in-out -0.7s infinite; }
#m-leaf { transform-origin: 215px 700px; animation: m-leaf 2.6s ease-in-out infinite; }
#m-tail { transform-origin: 770px 700px; animation: m-tail 2.8s ease-in-out infinite; }
#m-body { transform-origin: 660px 740px; animation: m-breathe 2.8s ease-in-out infinite; }
#m-head { transform-origin: 590px 560px; animation: m-head 2.8s ease-in-out infinite; }
#m-mouth { transform-origin: 410px 450px; animation: m-mouth 1.1s ease-in-out infinite; }
#m-pompom { transform-origin: 672px 200px; animation: m-pompom 1.4s ease-in-out infinite; }
#m-eye-l, #m-eye-r { animation: m-blink 4.2s linear infinite; }
@keyframes m-bar { 50% { transform: scaleY(0.55); } }
@keyframes m-leaf { 50% { transform: rotate(-10deg); } }
@keyframes m-tail { 50% { transform: rotate(7deg); } }
@keyframes m-breathe { 50% { transform: scale(1.025); } }
@keyframes m-head { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(4deg) translateY(6px); } }
@keyframes m-mouth { 50% { transform: scaleY(0.82); } }
@keyframes m-pompom { 50% { transform: rotate(12deg); } }
@keyframes m-blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.08); } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>`;

await writeFile(path.join(process.cwd(), "public", "mascot-animated.svg"), SOURCE.replace("<defs>", `${STYLE}\n<defs>`));
console.log("✓ public/mascot-animated.svg");

// Dáng đang tải: tắc kè nhìn thấy ô chữ (Ä, Ö, ß), phóng lưỡi bắt rồi nhai. Mỗi chữ 2,4 giây, đủ ba chữ là 7,2 giây.
// Mốc thời gian phải khớp với <LoadingMascot> của app (mobile/src/components/MascotLoader.tsx).
const LOADING_VIEW = 'viewBox="-55 20 975 975"';
const LOADING_STYLE = `<style>
* { animation: 2.4s ease-in-out infinite; }
#m-waves { display: none; }
#m-leaf { transform-origin: 215px 700px; animation-name: l-leaf; }
#m-tail { transform-origin: 770px 700px; animation-name: l-tail; }
#m-body { transform-origin: 660px 740px; animation-name: l-body; }
#m-leg-l { animation-name: l-leg-l; }
#m-leg-r { animation-name: l-leg-r; }
#m-head { transform-origin: 590px 560px; animation-name: l-head; }
#m-mouth { transform-origin: 410px 450px; animation-name: l-mouth; }
#m-pompom { transform-origin: 672px 200px; animation-name: l-pompom; }
#m-eye-l { animation-name: l-eye-l; }
#m-eye-r { animation-name: l-eye-r; }
#m-joy { opacity: 0; animation-name: l-joy; }
#m-tongue { transform-origin: 330px 505px; animation-name: l-tongue; animation-timing-function: linear; }
#m-tip { animation-name: l-tip; animation-timing-function: linear; }
.m-tile { transform-box: fill-box; transform-origin: center; opacity: 0; animation: l-tile 7.2s linear infinite; }
#m-tile-2 { animation-delay: 2.4s; }
#m-tile-3 { animation-delay: 4.8s; }
@keyframes l-leaf { 0%, 100% { transform: none; } 40% { transform: rotate(-12deg); } 60% { transform: rotate(6deg); } }
@keyframes l-tail { 0%, 100% { transform: none; } 30% { transform: rotate(9deg); } 42% { transform: rotate(-5deg); } 70% { transform: rotate(7deg); } }
@keyframes l-body { 0%, 48%, 100% { transform: none; } 30% { transform: scale(.98, 1.015); } 60% { transform: scale(1.035); } 74% { transform: scale(.99); } }
@keyframes l-leg-l { 0%, 60%, 76%, 100% { transform: none; } 68% { transform: translateY(-12px); } }
@keyframes l-leg-r { 0%, 72%, 88%, 100% { transform: none; } 80% { transform: translateY(-12px); } }
@keyframes l-head { 0%, 100% { transform: none; } 30% { transform: rotate(5deg); } 36%, 46% { transform: rotate(-3deg); } 56% { transform: rotate(2deg); } 64% { transform: rotate(-1deg); } 80% { transform: rotate(3deg); } }
@keyframes l-mouth { 0%, 46%, 82%, 100% { transform: none; } 52%, 64%, 76% { transform: scaleY(.5); } 58%, 70% { transform: scaleY(.85); } }
@keyframes l-pompom { 0%, 100% { transform: none; } 30% { transform: rotate(-12deg); } 40% { transform: rotate(20deg); } 54% { transform: rotate(-10deg); } 68% { transform: rotate(12deg); } 84% { transform: rotate(-5deg); } }
@keyframes l-eye-l { 0% { transform: translate(44px, -20px); } 12%, 46% { transform: translate(-14px, 14px); } 49% { opacity: 1; } 49.1%, 77% { transform: translate(44px, -20px); opacity: 0; } 77.1%, 100% { transform: translate(44px, -20px); opacity: 1; } }
@keyframes l-eye-r { 0% { transform: translate(-12px, -22px); } 6% { transform: translate(-12px, -22px); } 18%, 46% { transform: translate(-16px, 14px); } 49% { opacity: 1; } 49.1%, 77% { transform: translate(-12px, -22px); opacity: 0; } 77.1%, 100% { transform: translate(-12px, -22px); opacity: 1; } }
@keyframes l-joy { 0%, 49% { opacity: 0; } 49.1%, 77% { opacity: 1; } 77.1%, 100% { opacity: 0; } }
@keyframes l-tongue { 0%, 33% { transform: rotate(5deg) scaleX(0); } 38%, 40% { transform: rotate(5deg) scaleX(1); } 48%, 100% { transform: rotate(5deg) scaleX(0); } }
@keyframes l-tip { 0%, 33% { transform: translate(368px, 32px); opacity: 0; } 33.1% { opacity: 1; } 38%, 40% { transform: none; opacity: 1; } 47.9% { opacity: 1; } 48%, 100% { transform: translate(368px, 32px); opacity: 0; } }
@keyframes l-tile { 0% { transform: translateY(-30px) scale(0) rotate(-25deg); opacity: 1; } 4% { transform: scale(1.12) rotate(6deg); } 6% { transform: none; } 9% { transform: translateY(-9px); } 12.6% { transform: none; } 13.33% { transform: translateX(-4px); } 16% { transform: translate(368px, 32px) scale(.42); opacity: 1; } 16.1%, 100% { transform: translate(368px, 32px) scale(0); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } #m-tongue, #m-tip { display: none; } #m-tile-1 { opacity: 1; } }
</style>`;
// Lưỡi gốc ở miệng (330, 505), nghiêng 5° cho đầu lưỡi chạm đúng tâm ô chữ (-38, 473)
const TONGUE = `<g id="m-tongue"><rect x="-40" y="484" width="376" height="42" rx="21" fill="#55303f"/><rect x="-34" y="492" width="376" height="26" rx="13" fill="#f58a8e"/></g>
  <g id="m-tip"><circle cx="-38" cy="473" r="37" fill="#f58a8e" stroke="#55303f" stroke-width="9"/><circle cx="-49" cy="461" r="9" fill="#fff" opacity=".6"/></g>
  `;
// Mắt cười híp lúc nhai, thay cho hai con ngươi
const JOY = `<path id="m-joy" d="M288 344 Q322 296 356 344 M476 326 Q512 276 548 326" fill="none" stroke="#55303f" stroke-width="17" stroke-linecap="round"/>
  `;
const GLYPHS = {
  // Chữ vẽ bằng nét, không phụ thuộc phông của máy
  1: ["#fbbf24", '<path d="M-70 507 L-38 443 L-6 507 M-58 486 L-18 486"/>', '<circle cx="-62" cy="434" r="7.5"/><circle cx="-14" cy="434" r="7.5"/>'],
  2: ["#5eead4", '<ellipse cx="-38" cy="481" rx="28" ry="27"/>', '<circle cx="-54" cy="435" r="7.5"/><circle cx="-22" cy="435" r="7.5"/>'],
  3: ["#fda4af", '<path d="M-62 510 L-62 457 C-62 428 -18 428 -18 453 C-18 468 -36 467 -36 476 C-36 486 -10 484 -10 499 C-10 513 -30 513 -38 505"/>', ""],
};
const tile = (n) => `<g id="m-tile-${n}" class="m-tile"><rect x="-101" y="410" width="126" height="126" rx="32" fill="${GLYPHS[n][0]}" stroke="#55303f" stroke-width="11"/><g fill="none" stroke="#55303f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[n][1]}</g><g fill="#55303f">${GLYPHS[n][2]}</g></g>`;
// Lưỡi nằm trong đầu (gật theo đầu), ô chữ nằm trên cùng
const LOADING = SOURCE.replace(/viewBox="[^"]+"/, LOADING_VIEW)
  .replace(/(<g id="m-eye-r">.*?<\/g>[\s\S]*?)(<\/g>\s*<g id="m-legs">)/, (_, eyesOn, legs) => `${eyesOn}${JOY}${TONGUE}${legs}`)
  .replace(/<\/g>\s*<\/svg>\s*$/, `${[1, 2, 3].map(tile).join("\n")}\n</g>\n</svg>\n`);
await writeFile(path.join(process.cwd(), "public", "mascot-loading.svg"), LOADING.replace("<defs>", `${LOADING_STYLE}\n<defs>`));
console.log("✓ public/mascot-loading.svg");

// Mỗi lớp = SVG gốc, ẩn hết các lớp còn lại. Mắt nằm trong đầu nên lớp "eyes" giữ đầu nhưng ẩn phần còn lại của đầu.
const TOP = ["m-waves", "m-branch", "m-tail", "m-body", "m-head", "m-legs"];
const hide = (ids) => `<style>${ids.map((id) => `#${id}`).join(", ")} { display: none; }</style>`;
const eyes = [...SOURCE.matchAll(/<g id="m-eye-[lr]">.*?<\/g>/g)].map((m) => m[0]).join("");
const group = SOURCE.match(/<g transform="[^"]+">/)[0];
const open = SOURCE.match(/^<svg[^>]*>/)[0];
const layers = {
  waves: SOURCE.replace("<defs>", `${hide(TOP.filter((id) => id !== "m-waves"))}\n<defs>`),
  branch: SOURCE.replace("<defs>", `${hide(TOP.filter((id) => id !== "m-branch"))}\n<defs>`),
  tail: SOURCE.replace("<defs>", `${hide(TOP.filter((id) => id !== "m-tail"))}\n<defs>`),
  body: SOURCE.replace("<defs>", `${hide(TOP.filter((id) => id !== "m-body"))}\n<defs>`),
  head: SOURCE.replace("<defs>", `${hide([...TOP.filter((id) => id !== "m-head"), "m-eye-l", "m-eye-r"])}\n<defs>`),
  eyes: `${open}${group}${eyes}</g></svg>`,
  legs: SOURCE.replace("<defs>", `${hide(TOP.filter((id) => id !== "m-legs"))}\n<defs>`),
};
await mkdir(PARTS_OUT, { recursive: true });
await Promise.all(
  Object.entries(layers).map(async ([name, svg]) => {
    await sharp(Buffer.from(svg)).resize(PART_SIZE).png({ compressionLevel: 9 }).toFile(path.join(PARTS_OUT, `${name}.png`));
    console.log(`✓ mascot-parts/${name}.png`);
  }),
);

// Lớp cho dáng đang tải: tách nhỏ hơn (miệng, lưỡi, từng mắt, mắt cười, quả bông, lá, từng chân, ô chữ). Ẩn mọi phần tử có hình rồi bật lại đúng lớp cần.
const LOADING_OUT = path.join(process.cwd(), "mobile", "assets", "images", "mascot-loading");
const LOADING_SIZE = 360; // 120pt trên màn 3x
const IDS = ["m-waves", "m-branch", "m-leaf", "m-tail", "m-body", "m-leg-l", "m-leg-r", "m-head", "m-mouth", "m-pompom", "m-eye-l", "m-eye-r", "m-joy", "m-tongue", "m-tip", "m-tile-1", "m-tile-2", "m-tile-3"];
const INSIDE = { "m-branch": ["m-leaf"], "m-head": ["m-mouth", "m-pompom", "m-eye-l", "m-eye-r", "m-joy", "m-tongue", "m-tip"] };
// visibility: con bật lại được dù cha đang ẩn (display thì không)
const only = (id) => `<style>${IDS.map((x) => `#${x}`).join(", ")} { visibility: hidden; } #${id} { visibility: visible; }${(INSIDE[id] ?? []).map((x) => ` #${x} { visibility: hidden; }`).join("")}</style>`;
await mkdir(LOADING_OUT, { recursive: true });
await Promise.all(
  IDS.filter((id) => id !== "m-waves").map(async (id) => {
    const name = id.slice(2);
    await sharp(Buffer.from(LOADING.replace("<defs>", `${only(id)}\n<defs>`))).resize(LOADING_SIZE).png({ compressionLevel: 9 }).toFile(path.join(LOADING_OUT, `${name}.png`));
    console.log(`✓ mascot-loading/${name}.png`);
  }),
);
