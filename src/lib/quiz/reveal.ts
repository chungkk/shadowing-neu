/**
 * Chuyển câu: chỉ cuộn khi đầu `el` thật sự bị thanh đầu trang (sticky .site-header) che — so với đáy thanh đầu trang,
 * không so với scroll-margin. Trước đây so với scroll-mt-20 (80px) trong khi thanh chỉ cao 56px: người học đặt khung
 * sát dưới thanh đầu trang (56–80px) thì mỗi lần chuyển câu trang lại tự kéo khung xuống ~24px, thanh số câu tụt khỏi màn hình.
 * Khi phải cuộn, `el` đặt theo scroll-margin-top của nó (scroll-mt-16 = 64px: ngay dưới thanh đầu trang).
 */
export function revealUnderHeader(el: HTMLElement | null) {
  if (!el) return;
  const header = document.querySelector(".site-header");
  const limit = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
  if (el.getBoundingClientRect().top >= limit - 1) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
}
