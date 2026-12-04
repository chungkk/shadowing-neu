"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { ownerImageAction, ownerRemoveImageAction } from "@/app/(app)/cam-nang/danh-ba/actions";
import { MAX_PHOTOS, providerImageUrl } from "@/lib/danh-ba-types";
import { Button } from "@/components/ui/Button";

/** Thu nhỏ ảnh trên trình duyệt (cạnh dài tối đa `max` px) → JPEG; logo giữ PNG để không mất nền trong suốt */
async function shrink(file: File, max: number, keepPng: boolean): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext("2d")!;
  const png = keepPng && file.type === "image/png";
  if (!png) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Không đọc được ảnh"))), png ? "image/png" : "image/jpeg", 0.85),
  );
}

type Props = { id: number; logoAt: number | null; photos: number[] };

/** Logo + ảnh giới thiệu của hồ sơ (chủ hồ sơ và admin) */
export default function ImageManager({ id, logoAt, photos }: Props) {
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, start] = useTransition();
  const logoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  function upload(slot: "logo" | "photo", files: FileList | null) {
    const list = Array.from(files ?? []).slice(0, slot === "logo" ? 1 : MAX_PHOTOS - photos.length);
    if (!list.length) return;
    setMsg({});
    start(async () => {
      for (const f of list) {
        try {
          const blob = await shrink(f, slot === "logo" ? 512 : 1600, slot === "logo");
          const fd = new FormData();
          fd.set("id", String(id));
          fd.set("slot", slot);
          fd.set("file", blob, slot === "logo" ? "logo" : "anh");
          const r = await ownerImageAction({}, fd);
          setMsg(r);
          if (r.error) break;
        } catch {
          setMsg({ error: "Không đọc được ảnh — thử ảnh JPEG hoặc PNG khác." });
          break;
        }
      }
      if (logoInput.current) logoInput.current.value = "";
      if (photoInput.current) photoInput.current.value = "";
    });
  }

  const remove = (file: "logo" | number) => start(() => ownerRemoveImageAction(id, file));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid size-20 place-items-center overflow-hidden rounded-xl border border-line bg-card-2">
          {logoAt ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={providerImageUrl(id, "logo", logoAt)} alt="Logo" className="size-full object-contain" />
          ) : (
            <span className="text-xs text-muted">Chưa có logo</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => logoInput.current?.click()} disabled={busy}>
            <ImagePlus className="size-4" aria-hidden /> {logoAt ? "Đổi logo" : "Tải logo"}
          </Button>
          {logoAt && (
            <Button size="sm" variant="ghost" onClick={() => remove("logo")} disabled={busy}>
              <Trash2 className="size-4" aria-hidden /> Xóa logo
            </Button>
          )}
        </div>
        <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload("logo", e.target.files)} />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-foreground">
          Ảnh giới thiệu <span className="font-normal text-muted tabular-nums">({photos.length}/{MAX_PHOTOS})</span>
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((at) => (
            <li key={at} className="relative overflow-hidden rounded-xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={providerImageUrl(id, at)} alt="" className="aspect-[4/3] w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(at)}
                disabled={busy}
                className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                aria-label="Xóa ảnh"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
          {photos.length < MAX_PHOTOS && (
            <li>
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                disabled={busy}
                className="grid aspect-[4/3] w-full place-items-center rounded-xl border border-dashed border-line text-sm text-muted hover:border-line-strong hover:text-foreground"
              >
                <span className="flex flex-col items-center gap-1">
                  <ImagePlus className="size-5" aria-hidden /> {busy ? "Đang tải…" : "Thêm ảnh"}
                </span>
              </button>
            </li>
          )}
        </ul>
        <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload("photo", e.target.files)} />
        <p className="field-hint">Ảnh văn phòng, cửa hàng, đội ngũ, sản phẩm… Chỉ đăng ảnh bạn có quyền sử dụng; ảnh có người phải được họ đồng ý.</p>
      </div>
      {msg.error && <p className="field-error text-sm">{msg.error}</p>}
      {msg.ok && !busy && <p className="text-sm text-muted">{msg.ok}</p>}
    </div>
  );
}
