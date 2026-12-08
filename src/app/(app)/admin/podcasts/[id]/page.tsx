import ChannelPage from "../../channels/[id]/page";

/** Trang 1 podcast: dùng chung trang kênh (lưới tập mới nhất + nút "Thêm bài" 1 chạm, Tự động đăng) — chỉ khác mục menu */
export default function PodcastPage(props: PageProps<"/admin/podcasts/[id]">) {
  return <ChannelPage {...props} section="podcasts" />;
}
