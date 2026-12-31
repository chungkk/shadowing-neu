/** Gửi bản ghi 1 câu lên server nghe (TinyASR, chưa đạt thì thêm Whisper) → chữ máy nghe được. Cần đăng nhập; server không lưu file */
export async function transcribeRecording(blob: Blob, target: string): Promise<string> {
  const form = new FormData();
  form.append("file", blob, `recording.${/mp4|m4a|aac/.test(blob.type) ? "mp4" : /ogg/.test(blob.type) ? "ogg" : "webm"}`);
  form.append("target", target);
  const res = await fetch("/api/v1/speech", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Lỗi máy chủ (${res.status})`);
  return data.text ?? "";
}
