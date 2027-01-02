import { NAV_START, isOutdated } from "@/lib/nav-signal";

/** Next gọi ngay khi người dùng bắt đầu chuyển trang (bấm link, router.push, back/forward) */
export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  const to = new URL(url, location.href);
  // Server đã lên bản mới: Next kiểu gì cũng phải tải lại cả trang sau khi hỏi server → đi thẳng, khỏi chờ thêm một lượt
  // và khỏi dùng vỏ trang cũ trỏ tới file JS không còn trên server.
  if (type === "push" && isOutdated() && to.origin === location.origin && to.pathname !== location.pathname) {
    location.assign(to.href);
  }
  document.documentElement.dataset.moved = ""; // bật nhịp chuyển trang (styles/motion/animations.css)
  window.dispatchEvent(new CustomEvent<string>(NAV_START, { detail: to.pathname + to.search }));
}
