/**
 * Khoá chọn track phụ đề. Phụ đề thủ công và phụ đề tự động (ASR) của YouTube hay trùng mã ngôn ngữ ("de")
 * → bản tự động mang tiền tố "a." (giống vssId của YouTube) để phân biệt. Dùng chung server + client.
 */
export const trackKey = (t: { languageCode: string; auto: boolean }) => (t.auto ? `a.${t.languageCode}` : t.languageCode);

/** Khoá của bản Whisper (để ở đây cho form phía trình duyệt dùng được) */
export const WHISPER_KEY = "whisper-v2";
