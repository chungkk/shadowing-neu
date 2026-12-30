"""HTTP nội bộ cho align.py. Mỗi lúc chạy 1 việc; kết quả giữ trong RAM 2 giờ.

POST /jobs   header X-Api-Key, X-Meta-Length: N — body = N byte JSON {"words", "breaks"} (canh chữ) hoặc {"transcribe": true} (chép lời) rồi tới audio → {"id"}
GET  /jobs/<id> → {"status": "queued|running|done|error", "result"?, "error"?}
GET  /health
"""
import hmac
import json
import os
import queue
import shutil
import tempfile
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import torch

from align import Aligner

KEY = os.environ.get("ALIGN_KEY", "")
MAX_BYTES = 220 * 1024 * 1024
MAX_QUEUE = 4
TTL = 2 * 3600
jobs, todo, ready = {}, queue.Queue(MAX_QUEUE), threading.Event()


def worker():
    torch.set_num_threads(int(os.environ.get("ALIGN_THREADS", "1")))
    aligner = Aligner(path=os.environ.get("ALIGN_MODEL_PATH") or "/model")
    ready.set()
    while True:
        jid, path, meta = todo.get()
        job, t0 = jobs[jid], time.time()
        job["status"] = "running"
        try:
            if meta.get("transcribe"):
                job["result"] = aligner.transcribe(path)
                print(f"[nghe] {len(job['result']['words'])} từ, {time.time() - t0:.0f}s", flush=True)
            else:
                job["result"] = aligner.align(path, meta["words"], meta["breaks"])
                print(f"[align] {len(meta['words'])} từ, chắc {job['result']['good']:.0%}, {time.time() - t0:.0f}s", flush=True)
            job["status"] = "done"
        except Exception as e:
            job.update(status="error", error=f"{type(e).__name__}: {e}"[:300])
            print("[align] lỗi", job["error"], flush=True)
        finally:
            job["at"] = time.time()
            os.unlink(path)


def valid(meta):
    if meta.get("transcribe") is True:
        return True
    w, b = meta.get("words"), meta.get("breaks")
    return (
        isinstance(w, list) and 0 < len(w) <= 60_000
        and all(isinstance(x, list) and len(x) == 3 and isinstance(x[0], (int, float)) and isinstance(x[1], str) for x in w)
        and isinstance(b, list) and b and b[0] == 0 and all(isinstance(x, int) for x in b)
        and all(x < y for x, y in zip(b, b[1:])) and b[-1] < len(w)
    )


class Handler(BaseHTTPRequestHandler):
    timeout = 120

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):
        if KEY and hmac.compare_digest(self.headers.get("X-Api-Key", "").encode(), KEY.encode()):
            return True
        self.close_connection = True
        self.reply(401, {"error": "sai khoá"})
        return False

    def do_GET(self):
        if self.path == "/health":
            return self.reply(200 if ready.is_set() else 503, {"ok": ready.is_set(), "queue": todo.qsize()})
        if not self.allowed():
            return
        job = jobs.get(self.path.removeprefix("/jobs/"))
        self.reply(200, {k: v for k, v in job.items() if k != "at"}) if job else self.reply(404, {"error": "không có việc này"})

    def do_POST(self):
        if not self.allowed():
            return
        self.close_connection = True
        size, head = int(self.headers.get("Content-Length") or 0), int(self.headers.get("X-Meta-Length") or 0)
        if self.path != "/jobs" or not 0 < head < size <= MAX_BYTES:
            return self.reply(400, {"error": "yêu cầu sai"})
        if todo.full():
            return self.reply(429, {"error": "đang bận"})
        fd, path = tempfile.mkstemp(prefix="align-")
        ok = False
        try:
            meta = json.loads(self.rfile.read(head))
            with os.fdopen(fd, "wb") as f:
                shutil.copyfileobj(_Limited(self.rfile, size - head), f, 1 << 20)
            if os.path.getsize(path) != size - head or not valid(meta):
                return self.reply(400, {"error": "dữ liệu thiếu hoặc sai"})
            now = time.time()
            for k in [k for k, v in list(jobs.items()) if v.get("at", now) < now - TTL]:
                jobs.pop(k, None)
            jid = uuid.uuid4().hex
            jobs[jid] = {"status": "queued"}
            try:
                todo.put_nowait((jid, path, meta))
            except queue.Full:
                del jobs[jid]
                return self.reply(429, {"error": "đang bận"})
            ok = True
            self.reply(202, {"id": jid})
        finally:
            if not ok:
                os.unlink(path)

    def log_message(self, *a):
        pass


class _Limited:
    def __init__(self, f, n):
        self.f, self.n = f, n

    def read(self, k):
        d = self.f.read(min(k, self.n))
        self.n -= len(d)
        return d


if __name__ == "__main__":
    if not KEY:
        raise SystemExit("Thiếu ALIGN_KEY")
    threading.Thread(target=worker, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
