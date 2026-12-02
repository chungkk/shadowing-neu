/** Trang kênh YouTube (admin) để quay lại sau khi lưu bài — chỉ nhận đúng dạng /admin/channels/<id>?n=…&f=…, khác thì bỏ */
export const channelBack = (v: unknown): string | undefined =>
  typeof v === "string" && /^\/admin\/channels\/\d+(\?[\w=&]*)?$/.test(v) ? v : undefined;
