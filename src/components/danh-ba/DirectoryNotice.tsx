import { Info } from "lucide-react";

/** Giải thích nguồn dữ liệu, nhãn và quyền yêu cầu xóa — cuối các trang danh bạ */
export default function DirectoryNotice() {
  return (
    <section aria-labelledby="dir-notice" className="card flex flex-col gap-3 p-5 text-sm leading-relaxed text-muted sm:p-6">
      <h2 id="dir-notice" className="section-title flex items-center gap-2 text-base">
        <Info className="size-4 text-accent-text" aria-hidden /> Về danh bạ này
      </h2>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        <li>
          Hồ sơ đến từ ba nguồn: nhà cung cấp tự đăng, HalloVN tự nhập, hoặc tổng hợp từ nguồn dữ liệu công khai (ghi rõ nguồn và giấy phép trên từng hồ sơ). Hồ sơ tổng hợp có thể chưa đầy đủ hoặc đã cũ.
        </li>
        <li>
          Nhãn <b className="text-foreground">Đã xác nhận</b> nghĩa là chính nhà cung cấp đã gửi hoặc nhận quản lý hồ sơ — không phải lời đánh giá về chất lượng dịch vụ. HalloVN không môi giới, không nhận hoa hồng; bạn liên hệ và ký hợp đồng trực tiếp với nhà cung cấp.
        </li>
        <li>Đánh giá do người dùng đã đăng nhập viết và được kiểm duyệt trước khi hiện. Thứ tự hiển thị không phụ thuộc tiền trả.</li>
        <li>
          Đây là hồ sơ của bạn, hoặc bạn muốn sửa / xóa? Dùng mục <b className="text-foreground">“Sửa, nhận quản lý hoặc xóa hồ sơ”</b> trong từng hồ sơ — miễn phí, xử lý trong tối đa 14 ngày.
        </li>
      </ul>
      <p className="text-xs">Toạ độ mã bưu chính: GeoNames (CC BY 4.0).</p>
    </section>
  );
}
