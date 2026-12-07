/** Ký tự đầu của tên — cắt theo ký tự hiển thị (emoji, chữ có dấu tổ hợp), không cắt đôi cặp UTF-16 thành "�" */
const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("vi", { granularity: "grapheme" }) : null;
function initial(name: string) {
  const t = name.trim();
  if (!t) return "?";
  const first = segmenter ? (segmenter.segment(t)[Symbol.iterator]().next().value?.segment ?? "") : Array.from(t)[0];
  return first.toUpperCase() || "?";
}

export type AvatarUser = { id: number; name: string; avatarAt: number | null };

/** Ảnh đại diện tròn; chưa có ảnh → chữ cái đầu tên trên nền đen/trắng tương phản cao. className: kích thước + cỡ chữ */
export default function Avatar({ user, className }: { user: AvatarUser; className: string }) {
  if (user.avatarAt) {
    // ?v= đổi mỗi lần đổi ảnh → trình duyệt không dùng ảnh cũ trong cache
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/v1/avatar/${user.id}?v=${user.avatarAt}`} alt="" className={`${className} shrink-0 rounded-full object-cover ring-1 ring-line`} />;
  }
  return (
    <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-foreground font-display font-extrabold text-background ring-1 ring-line`}>
      {initial(user.name)}
    </span>
  );
}
