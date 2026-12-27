"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/site";

/**
 * Chỉ nạp quảng cáo tự động (Auto ads) trên các trang công khai giàu nội dung biên tập tự viết của HalloVN:
 * trang chủ, chuyên mục Ngữ pháp (58 bài), Góc tiếng Đức (/blog), danh mục bài theo trình độ, kho từ vựng & trang bộ từ (đã có bảng tra cứu SSR),
 * trang tổng quan / chủ đề Lái xe & LiD và trang Giới thiệu.
 * Không nạp trên trang chủ đề con /vocab/decks/<slug>/<topic>, trang làm bài/thi thử, trang khoá sau đăng nhập,
 * trang phát lại video YouTube của người khác (/tieng-duc/<slug>, /thuyet-minh), trang cá nhân, quản trị và pháp lý.
 * Tự chèn thẻ <script> thuần thay cho next/script: next/script gắn data-nscript, AdSense báo "head tag doesn't support data-nscript".
 */
const AD_PAGES = [
  /^\/$/,
  /^\/ngu-phap(\/[^/]+)?$/,
  /^\/blog(\/[^/]+)?$/,
  /^\/cam-nang(\/.*)?$/,
  /^\/tieng-duc(\/trinh-do\/[^/]+)?$/,
  /^\/vocab(\/decks\/[^/]+)?$/,
  /^\/lai-xe(\/hoc)?$/,
  /^\/leben-in-deutschland(\/chu-de)?$/,
  /^\/about$/,
];

const SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

export default function AdsenseScript() {
  const path = usePathname();
  const allowed = AD_PAGES.some((re) => re.test(path));

  useEffect(() => {
    if (!allowed || document.querySelector(`script[src="${SRC}"]`)) return;
    const add = () => {
      if (document.querySelector(`script[src="${SRC}"]`)) return;
      const el = document.createElement("script");
      el.async = true;
      el.src = SRC;
      el.crossOrigin = "anonymous";
      document.head.appendChild(el);
    };
    // Như strategy="lazyOnload": đợi trang tải xong để không giành băng thông với nội dung chính
    if (document.readyState === "complete") add();
    else window.addEventListener("load", add, { once: true });
    return () => window.removeEventListener("load", add);
  }, [allowed]);

  return null;
}
