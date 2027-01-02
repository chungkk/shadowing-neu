import type { NextConfig } from "next";

/**
 * Bot nhận <title> + canonical ngay trong <head> thay vì stream xuống <body> (Google bỏ qua canonical nằm trong <body>).
 * = danh sách mặc định của Next (next/dist/shared/lib/router/utils/html-bots.js) + Googlebot — nâng cấp Next thì so lại.
 */
const HTML_LIMITED_BOTS =
  /Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i;

// Mã riêng của mỗi lần build, gắn cứng vào JS lúc build (các tiến trình con của next build thừa hưởng cùng giá trị) → lib/nav-signal.ts
process.env.NEXT_PUBLIC_BUILD_STAMP ||= Date.now().toString(36);

const nextConfig: NextConfig = {
  htmlLimitedBots: HTML_LIMITED_BOTS,
  // Build gọn cho Docker (Coolify): .next/standalone/server.js
  output: "standalone",
  serverExternalPackages: ["ws", "onnxruntime-web", "onnxruntime-node"],
  outputFileTracingExcludes: { "/*": ["data/**/*"] },
  // API câu hỏi lái xe (app iOS/Android) đọc catalog JSON lúc chạy; API thuyết minh cần binary C++ của onnxruntime-node; Cẩm nang đọc markdown & luật gốc
  outputFileTracingIncludes: {
    "/api/fuehrerschein/**": ["./content/laixe/catalog/*.json", "./content/laixe/catalog_all/*.json"],
    "/api/v1/dub/**": ["./node_modules/onnxruntime-node/bin/**/*"],
    "/api/v1/speech": ["./vendor/tinyasr/*"],
    "/cam-nang/**": ["./content/tro-ly/articles/*.md", "./content/tro-ly/laws/*.md"],
    "/og/cam-nang/**": ["./content/tro-ly/articles/*.md"],
    "/sitemap.xml": ["./content/tro-ly/articles/*.md"],
  },
  // Ảnh trên các trang giới thiệu của hallovn.de
  images: {
    remotePatterns: [{ protocol: "https", hostname: "upload.wikimedia.org", pathname: "/wikipedia/**" }],
  },
  experimental: {
    // Vỏ trang tải trước chỉ chứa phần tĩnh (dữ liệu người dùng luôn lấy mới) → giữ 30 phút thay vì 5, để không một lúc vẫn bấm là mở
    staleTimes: { static: 1800 },
    agentUpgrade: "security",
    // Phụ đề SRT của video dài có thể vượt giới hạn mặc định 1MB
    serverActions: { bodySizeLimit: "5mb" },
    // Root layout nằm trong route group (app) → trang 404 cho đường dẫn lạ ở app/global-not-found.tsx
    globalNotFound: true,
  },
  // Chưa có script-src: CSP theo nonce buộc mọi trang render động, không hợp với partialPrefetching
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
        {
          key: "Content-Security-Policy",
          value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self' https://appleid.apple.com https://accounts.google.com",
        },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    },
    // Ảnh câu hỏi LiD có mã nội dung trong tên (q26.48d9065a.jpg, qbw1.18061c05.jpeg) → cache lâu dài; huy hiệu bang (bw.png) ít khi đổi → 1 tuần
    { source: "/lid/:file(q[^/]+\\.[0-9a-f]{8}\\.jpe?g)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    // Ảnh câu hỏi lái xe: tên có ngày phát hành của ảnh gốc → ảnh mới = tên mới
    { source: "/laixe/img/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    // Linh vật có ở mọi đầu trang: không lưu đệm thì mỗi lần mở trang lại hỏi server, hình bật ra sau chữ
    { source: "/:file(mascot[a-z-]*\\.svg)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    { source: "/lid/wappen/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
  ],
  redirects: async () => [
    // Trang Tiến độ & thành tích đã gộp vào Hồ sơ & cài đặt
    { source: "/stats", destination: "/settings#ho-so", permanent: true }, // khối Thành tích nằm trong mục "Hồ sơ & tiến độ"
    // Khu Trò chơi đã bỏ: link cũ (đã được index) → Từ vựng
    { source: "/games", destination: "/vocab", permanent: true },
    { source: "/games/:path*", destination: "/vocab", permanent: true },
    // Trang tự luyện bằng link YouTube đã bỏ: link cũ (kể cả nguồn lưu trong sổ từ) → thư viện bài
    { source: "/watch/:path*", destination: "/tieng-duc", permanent: true },
    // Tab Lái xe: link cũ của chương / ôn câu sai
    { source: "/lai-xe/:c(\\d\\.\\d\\.\\d{2})", destination: "/lai-xe/hoc/:c", permanent: true },
    { source: "/lai-xe/on-tap", destination: "/lai-xe/cau-sai", permanent: true },
    // Bộ lọc kênh cũ ?channel=easy-german → trang kênh riêng
    { source: "/tieng-duc", has: [{ type: "query", key: "channel", value: "(?<ch>[a-z0-9-]+)" }], destination: "/tieng-duc/kenh/:ch", permanent: true },
    { source: "/leben-in-deutschland/on-tap", destination: "/leben-in-deutschland/cau-sai", permanent: true },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
