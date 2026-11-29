import Link from "next/link";
import type { ComponentProps } from "react";
import { cva, cx, type VariantProps } from "class-variance-authority";

/**
 * Nút chuẩn HalloVN — MỘT chỗ khai báo mọi biến thể nút.
 * Hình dạng thật nằm ở src/app/(app)/styles/components/button.css; file này chỉ chọn class.
 *
 *   <Button variant="primary" size="sm">Lưu</Button>
 *   <ButtonLink href="/stats" variant="ghost">Xem</ButtonLink>
 *   <IconButton aria-label="Đóng"><X className="size-5" /></IconButton>
 *   <IconButtonLink href="/" aria-label="Quay lại"><ArrowLeft /></IconButtonLink>
 *   <Link className={buttonVariants({ variant: "primary" })}>…</Link>   ← khi cần class cho thẻ khác
 *
 * Thêm biến thể: thêm class .btn-<tên> trong button.css → thêm 1 dòng vào `variant` bên dưới.
 */
export const buttonVariants = cva("btn", {
  variants: {
    variant: {
      default: "",
      primary: "btn-primary", // hành động chính (xanh lá)
      ink: "btn-ink", // nút đen/trắng tương phản cao
      inverse: "btn-inverse", // nút trắng trên dải màu header
      soft: "btn-soft", // phụ, nền xanh nhạt
      ghost: "btn-ghost", // không viền, không nền
      amber: "btn-amber",
      red: "btn-red", // xoá / nguy hiểm
      record: "btn-record", // bắt đầu ghi âm
      recording: "btn-recording", // đang ghi âm (nhấp nháy)
    },
    size: {
      sm: "btn-sm",
      md: "",
      lg: "btn-lg",
    },
    block: {
      true: "btn-block",
      false: "",
    },
  },
  defaultVariants: { variant: "default", size: "md", block: false },
});

export type ButtonVariants = VariantProps<typeof buttonVariants>;

export function Button({ variant, size, block, className, type = "button", ...props }: ComponentProps<"button"> & ButtonVariants) {
  return <button type={type} className={buttonVariants({ variant, size, block, className })} {...props} />;
}

export function ButtonLink({ variant, size, block, className, ...props }: ComponentProps<typeof Link> & ButtonVariants) {
  return <Link className={buttonVariants({ variant, size, block, className })} {...props} />;
}

/** Class của nút chỉ có icon — dùng cho thẻ không phải <button>/<Link> (vd <a target="_blank">). */
export const iconButtonClass = (className?: string) => cx("btn-icon", className);

/** Nút chỉ có icon — bắt buộc aria-label để trình đọc màn hình biết nút làm gì. */
export function IconButton({ className, type = "button", ...props }: ComponentProps<"button"> & { "aria-label": string }) {
  return <button type={type} className={iconButtonClass(className)} {...props} />;
}

export function IconButtonLink({ className, ...props }: ComponentProps<typeof Link> & { "aria-label": string }) {
  return <Link className={iconButtonClass(className)} {...props} />;
}
