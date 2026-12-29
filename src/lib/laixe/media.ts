// Địa chỉ ảnh / video câu hỏi lái xe — dùng chung web + app (không import gì để app dùng được).
// Bộ câu hỏi giữ URL gốc; mọi thứ hiện cho người học đều do hallovn.de phục vụ:
// - ảnh gốc ở Google Storage: public/laixe/img/<ngày>_<tên>.webp (tạo bằng scripts/import-laixe-images.mjs)
// - ảnh ckk.biz: public/ckk/images
// - video (~400 MB): nginx ckk-downloads trên VPS, Traefik router hallovn-media = hallovn.de/download/media/ (docs/downloads.md)

export const REMOTE_IMAGES = "https://storage.googleapis.com/theory-svc-production-media/media/de/";
const CKK_IMAGES = "https://ckk.biz/ckk/images/";
const CKK_MEDIA = "https://ckk.biz/download/media/";

/** URL gốc → đường dẫn trên hallovn.de ("/laixe/img/…"); URL lạ giữ nguyên */
export function laixeMediaPath(url: string): string {
  if (url.startsWith(REMOTE_IMAGES)) return "/laixe/img/" + url.slice(REMOTE_IMAGES.length).replace(/\//g, "_").replace(/\.[a-z]+$/i, ".webp");
  if (url.startsWith(CKK_IMAGES)) return "/ckk/images/" + url.slice(CKK_IMAGES.length);
  if (url.startsWith(CKK_MEDIA)) return "/download/media/" + url.slice(CKK_MEDIA.length);
  return url;
}
