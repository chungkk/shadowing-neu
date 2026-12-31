# TinyASR (Telegram)

Nhận dạng giọng nói tiếng Đức chạy ngay trên server, không cần key, không gửi bản ghi đi đâu. Dùng để chấm nói Shadowing: `src/lib/tinyasr.ts`.

- Nguồn: https://github.com/dkaraush/tinyasr, commit `c2e03f26442ab2e4b9e14c3919a85eede2f86d84` (model: https://huggingface.co/TelegramMessenger/TinyASR). Giấy phép Apache 2.0 (`LICENSE`).
- `tinyasr.wasm` = `web/tinyasr-relaxed.wasm` (cần relaxed SIMD: Node ≥ 22), `fr-de.tzf.gz` = model Pháp + Đức, `silero_vad.onnx.gz` = Silero VAD (MIT).
- `worker.mjs` là code của HalloVN. Cả thư mục được chép vào image qua `outputFileTracingIncludes` trong `next.config.ts`.

SHA-256:

```
02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d  tinyasr.wasm
bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226  fr-de.tzf.gz
4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13  silero_vad.onnx.gz
```
