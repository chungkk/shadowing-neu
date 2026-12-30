/** Trang danh sách bài / kênh YouTube / podcast (admin) để quay lại sau khi lưu bài — chỉ nhận đường dẫn nội bộ hợp lệ, khác thì bỏ */
export const channelBack = (v: unknown): string | undefined =>
  typeof v === "string" && /^\/admin\/((channels|podcasts)\/\d+|lessons|new-lessons)(\?[\w=&%+.-]*)?$/.test(v) ? v : undefined;

/** Như channelBack, thêm trang học /tieng-duc/<slug> (nút ✎ Sửa bài trên trang học → lưu / huỷ xong quay lại bài) */
export const lessonFormBack = (v: unknown): string | undefined =>
  channelBack(v) ?? (typeof v === "string" && /^\/tieng-duc\/[\w-]+$/.test(v) ? v : undefined);

/** Trang admin của 1 kênh: podcast nằm ở mục Podcast riêng, kênh YouTube ở mục Kênh */
export const channelPath = (c: { id: number; kind?: string }) => `/admin/${c.kind === "podcast" ? "podcasts" : "channels"}/${c.id}`;

/** Danh sách chứa kênh đó */
export const channelListPath = (kind?: string) => (kind === "podcast" ? "/admin/podcasts" : "/admin/channels");
