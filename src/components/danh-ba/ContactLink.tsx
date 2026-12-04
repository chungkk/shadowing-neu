"use client";

import type { ComponentProps } from "react";
import { trackContactAction } from "@/app/(app)/cam-nang/danh-ba/actions";

/** Link liên hệ (gọi, WhatsApp, email, website…) có đếm lượt bấm cho thống kê của chủ hồ sơ */
export default function ContactLink({ providerId, onClick, ...props }: ComponentProps<"a"> & { providerId: number }) {
  return (
    <a
      {...props}
      onClick={(e) => {
        trackContactAction(providerId).catch(() => {});
        onClick?.(e);
      }}
    />
  );
}
