/** Trang kênh YouTube / podcast (admin) để quay lại sau khi lưu bài — chỉ nhận đúng dạng /admin/(channels|podcasts)/<id>?n=…&f=…, khác thì bỏ */
export const channelBack = (v: unknown): string | undefined =>
  typeof v === "string" && /^\/admin\/(channels|podcasts)\/\d+(\?[\w=&]*)?$/.test(v) ? v : undefined;

/** Trang admin của 1 kênh: podcast nằm ở mục Podcast riêng, kênh YouTube ở mục Kênh */
export const channelPath = (c: { id: number; kind?: string }) => `/admin/${c.kind === "podcast" ? "podcasts" : "channels"}/${c.id}`;

/** Danh sách chứa kênh đó */
export const channelListPath = (kind?: string) => (kind === "podcast" ? "/admin/podcasts" : "/admin/channels");
