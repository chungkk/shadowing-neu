// Luồng riêng chạy TinyASR (WebAssembly): nhận { id, pcm } (Float32Array 16 kHz mono) → trả { id, text } hoặc { id, error }.
// Gọi từ src/lib/tinyasr.ts. Tài liệu API C: include/tinyasr.h trong repo gốc.
import { readFileSync } from "node:fs";
import { parentPort } from "node:worker_threads";
import { gunzipSync } from "node:zlib";

const read = (name) => readFileSync(new URL(name, import.meta.url));
const x = new WebAssembly.Instance(new WebAssembly.Module(read("tinyasr.wasm")), { env: { now: () => performance.now() / 1000 } }).exports;

const ERR = 512;
const err = x.tinyasr_alloc(ERR);
// Bộ nhớ wasm lớn thêm thì buffer cũ hỏng → luôn lấy lại
const put = (bytes) => {
  const p = x.tinyasr_alloc(bytes.length);
  new Uint8Array(x.memory.buffer, p, bytes.length).set(bytes);
  return p;
};
const str = (p) => {
  const mem = new Uint8Array(x.memory.buffer);
  return new TextDecoder().decode(mem.subarray(p, mem.indexOf(0, p)));
};

const asr = gunzipSync(read("fr-de.tzf.gz"));
const vad = gunzipSync(read("silero_vad.onnx.gz"));
const [asrPtr, vadPtr] = [put(asr), put(vad)];
const model = x.tinyasr_load(asrPtr, asr.length, vadPtr, vad.length, err, ERR);
if (!model) throw new Error(`TinyASR không nạp được model: ${str(err)}`);
x.tinyasr_dealloc(asrPtr, asr.length);
x.tinyasr_dealloc(vadPtr, vad.length);
const german = put(new TextEncoder().encode("de\0"));

const CHUNK = 5 * 16_000;

function transcribe(pcm) {
  const file = x.tinyasr_file_new(model, german, 0, err, ERR);
  if (!file) throw new Error(str(err));
  const words = [];
  const drain = () => {
    for (let r; (r = x.tinyasr_file_next(file)); ) words.push(...JSON.parse(str(r)));
  };
  for (let at = 0; at < pcm.length; at += CHUNK) {
    const part = pcm.subarray(at, at + CHUNK);
    const p = x.tinyasr_alloc(part.length * 4);
    new Float32Array(x.memory.buffer, p, part.length).set(part);
    x.tinyasr_file_push(file, p, part.length);
    x.tinyasr_dealloc(p, part.length * 4);
    drain();
  }
  x.tinyasr_file_finish(file);
  drain();
  x.tinyasr_file_free(file);
  return words.map((w) => w.text).join(" ").replace(/\s+/g, " ").trim();
}

parentPort.on("message", ({ id, pcm }) => {
  try {
    parentPort.postMessage({ id, text: transcribe(pcm) });
  } catch (e) {
    parentPort.postMessage({ id, error: String(e?.message ?? e) });
    // Lỗi trong wasm (trap) làm hỏng trạng thái → bỏ luồng này, lượt sau mở luồng mới
    if (e instanceof WebAssembly.RuntimeError) setImmediate(() => process.exit(1));
  }
});
