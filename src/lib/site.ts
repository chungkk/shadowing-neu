/** Địa chỉ trang chính thức — link canonical / Open Graph / sitemap đều tính theo đây */
export const SITE_URL = process.env.SITE_URL || "https://hallovn.de";

/** Tài khoản Google AdSense (thẻ meta xác minh ở layout, script quảng cáo ở components/AdsenseScript.tsx) */
export const ADSENSE_CLIENT = "ca-pub-5590145594898560";

/** Ứng dụng HalloVN chính thức trên Apple App Store */
export const APP_STORE_URL = "https://apps.apple.com/de/app/hallovn-vi%E1%BB%87t-%C4%91%E1%BB%A9c/id6840437226";

/** Tiện ích mở rộng HalloVN chính thức trên Chrome Web Store */
export const CHROME_EXTENSION_URL =
  "https://chromewebstore.google.com/detail/hallovn-%E2%80%94-thuy%E1%BA%BFt-minh-ti%E1%BA%BF/cnjjokhhhlmgnhnfdengnfkkmldgngef";

/** Cẩm nang tạm ẩn (12/2026): false = bỏ mọi lối vào trên web (menu, trang chủ, chân trang, 404, link trong bài).
 *  Trang /cam-nang/* và sitemap vẫn giữ để link cũ và kết quả Google không gãy. Bật lại: đổi thành true. */
export const SHOW_CAM_NANG: boolean = false;
