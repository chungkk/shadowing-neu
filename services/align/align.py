"""Canh từng từ của phụ đề theo audio (CTC forced alignment, Cohere Transcribe 2 Nano). Chữ giữ nguyên, chỉ đổi giờ.
Cùng model đó cũng chép lời (transcribe): thêm một "tai" độc lập để đối chiếu phụ đề (src/lib/lesson-polish.ts).

align(audio_path, words, breaks) -> {"words": [[start, end], ...], "good": tỉ lệ từ canh chắc chắn}
transcribe(audio_path) -> {"words": [[start, text, end], ...]}
"""
import subprocess

import numpy as np
import torch
from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor
from transformers.models.cohere_asr_v2.processing_cohere_asr_v2 import _place_word_boundaries

MODEL = "CohereLabs/cohere-transcribe-2.0-nano"  # Apache 2.0
SR = 16000
HOP = 160
MEL = HOP / SR  # 10 ms / khung phổ (đầu ranh giới từ)
FR = 8 * MEL  # 80 ms / khung CTC
BLOCK = 300  # giây audio đưa vào bộ xử lý mỗi lần
SPAN = 45  # giây: canh từng cụm câu ~45 s
SLACK = 4  # giây: chữ được lệch tối đa chừng này so với giờ cũ
MIN_SCORE = -1.5  # điểm trung bình dưới mức này = không chắc → suy từ các từ quanh nó
JUNK = 8834  # mảnh từ tiếng Hy Lạp luôn được điểm ~800 (nhãn khác ~100) → để lại thì mọi điểm khác về −600
SCALE = 10  # thang điểm của Nano rất gắt: từ đúng vẫn thua từ na ná ~10 điểm
STAR = -1.5  # điểm của nhãn "bất kỳ": nhạc, tiếng động, lời không có trong phụ đề


class Aligner:
    def __init__(self, device="cpu", path=MODEL):
        self.device = device
        self.proc = AutoProcessor.from_pretrained(path)
        self.model = AutoModelForSpeechSeq2Seq.from_pretrained(path, dtype=torch.float32).eval()
        self.model.to(device)
        head = self.model.config.alignment_head_config
        self.layers = [head.word_timestamp_layer + 1, head.word_boundary_layer + 1]

    def emissions(self, path, classes):
        """→ (điểm CTC của các nhãn trong `classes`, giờ bắt đầu từng khung CTC, điểm đầu / cuối từ trên từng khung 10 ms)."""
        x = self._read(path)
        ctc, at, edge = [], [], np.full((len(x) // HOP + 1, 2), -20.0, np.float32)
        b = 0
        while b < len(x):
            e = self._cut(x, b)
            t = b // HOP
            # Bộ xử lý tự cắt mỗi khối thành khúc ≤ 35 s ở chỗ yên
            inp = self.proc.apply_transcription_request(x[b:e].astype(np.float32) / 32768, language="de")
            for f, m in zip(inp["input_features"], inp["attention_mask"]):
                n = int(m.sum())
                f, m = f[None, :n].to(self.device), m[None, :n].to(self.device)
                with torch.inference_mode():
                    enc = self.model.model.encoder(f, attention_mask=m, output_hidden_states=self.layers)
                    z = self.model.get_alignment_logits(enc, f, m)
                    k = -(-n // 8)
                    y = z.word_timestamp_logits[0, :k].float()
                    y[:, JUNK] = -1e4
                    ctc.append(((y - y.amax(-1, keepdim=True)) / SCALE)[:, classes].cpu().numpy())
                    g = torch.nn.functional.logsigmoid(z.word_boundary_logits[0, :n].float()).cpu().numpy()
                at.append((t + 8 * np.arange(k)) * MEL)
                g = g[: len(edge) - t]
                edge[t : t + len(g)] = g
                t += n
            b = e
        return np.concatenate(ctc), np.concatenate(at), edge

    def transcribe(self, path):
        """Chép lời nguyên văn (tiếng Đức), giờ từng từ."""
        x, out, b = self._read(path), [], 0
        while b < len(x):
            e = self._cut(x, b)
            inp = self.proc.apply_transcription_request(x[b:e].astype(np.float32) / 32768, language="de")
            t = b / SR
            for k in range(len(inp["input_features"])):
                one = {name: inp[name][k : k + 1].to(self.device) for name in ("input_features", "attention_mask", "decoder_input_ids")}
                with torch.inference_mode():
                    o = self.model.generate(**one, return_alignment_logits=True)
                text = self.proc.decode(o.sequences, skip_special_tokens=True)
                r = self.proc.align_word_timestamps(text, o.alignment_logits, one["attention_mask"], language="de")[0]
                out += [[round(t + c["timestamp"][0], 2), c["text"].strip(), round(t + c["timestamp"][1], 2)] for c in r["chunks"] if c["text"].strip()]
                t += int(one["attention_mask"].sum()) * MEL
            b = e
        return {"words": out}

    @staticmethod
    def _read(path):
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True, check=True
        ).stdout
        x = np.frombuffer(raw, dtype=np.int16)
        if len(x) < SR:
            raise ValueError("audio quá ngắn")
        return x

    @staticmethod
    def _cut(x, b):
        """Hết khối bắt đầu ở mẫu b: chỗ yên nhất trong 20 s cuối của BLOCK giây (từng khối một → RAM không tăng theo độ dài bài)."""
        e = b + BLOCK * SR
        if e + 20 * SR >= len(x):
            return len(x)
        w = SR // 5
        y = np.abs(x[e - 20 * SR : e].astype(np.float32)).reshape(-1, w).mean(1)
        return (e - 20 * SR + int(y.argmin()) * w + w // 2) // HOP * HOP

    def labels(self, w):
        return [i for _, ids in self.proc._map_to_ctc_labels(w, False) for i in ids]

    def align(self, path, words, breaks):
        """words: [[start, text, end|None]]; breaks: chỉ số từ mở đầu mỗi câu (tăng dần, bắt đầu bằng 0)."""
        labs = [self.labels(w[1]) for w in words]
        # Bộ nhãn có hàng nghìn mảnh từ → chỉ giữ những mảnh có trong bài; blank = 0, "bất kỳ" = cột cuối
        blank = self.proc.alignment_tokenizer.convert_tokens_to_ids(self.proc.word_start_token)
        classes = [blank] + sorted({i for x in labs for i in x} - {blank})
        col = {c: i for i, c in enumerate(classes)}
        return self.align_emissions(*self.emissions(path, classes), words, breaks, [[col[i] for i in x] for x in labs])

    def align_emissions(self, em, at, edge, words, breaks, labs):
        n = len(words)
        star = em.shape[1]
        ends = [w[2] if w[2] is not None else min(words[i + 1][0] if i + 1 < n else w[0] + 0.5, w[0] + 1.5) for i, w in enumerate(words)]
        sents = [(a, (breaks[i + 1] if i + 1 < len(breaks) else n) - 1) for i, a in enumerate(breaks)]
        found = [None] * n
        k = 0
        while k < len(sents):
            j = k
            while j + 1 < len(sents) and ends[sents[j + 1][1]] - words[sents[k][0]][0] < SPAN:
                j += 1
            # Thêm 1 câu mỗi bên làm ngữ cảnh → mép cửa sổ không rơi vào câu đang canh
            a, b = max(0, k - 1), min(len(sents) - 1, j + 1)
            f0 = max(0, int(np.searchsorted(at, words[sents[a][0]][0] - SLACK)))
            f1 = min(len(em), int(np.searchsorted(at, ends[sents[b][1]] + SLACK)))
            tg, own = [star], [-1]
            for s in range(a, b + 1):
                for w in range(sents[s][0], sents[s][1] + 1):
                    if not labs[w]:
                        continue
                    tg += labs[w]
                    own += [w] * len(labs[w])
                if tg[-1] != star:
                    tg.append(star)
                    own.append(-1)
            e = em[f0:f1]
            if len(tg) > 2 and len(e) > len(tg) * 1.05 + 5:
                free = np.maximum(e[:, 0], STAR)[:, None]
                self._collect(np.concatenate([e, free], 1), tg, own, at[f0:f1], sents[k][0], sents[j][1], found)
            k = j + 1
        self._refine(found, edge)
        return self._fill(words, ends, labs, found)

    @staticmethod
    def _collect(lp, tg, own, at, lo, hi, found):
        lab, score, pos = viterbi(lp, np.array(tg), 0)
        per = {}
        for f in np.nonzero(lab)[0]:
            w = own[pos[f]]
            if lo <= w <= hi and w >= 0:
                per.setdefault(w, {}).setdefault(pos[f], []).append((f, score[f]))
        for w, parts in per.items():
            fs = [f for c in parts.values() for f, _ in c]
            found[w] = (at[min(fs)], at[max(fs)] + FR, float(np.mean([max(s for _, s in c) for c in parts.values()])))

    def _refine(self, found, edge):
        """Đầu ranh giới từ (10 ms) chỉnh lại mốc CTC (80 ms); không xếp được thì giữ mốc CTC."""
        ok = [i for i, r in enumerate(found) if r and r[2] > MIN_SCORE]
        ok = [i for k, i in enumerate(ok) if not k or found[i][0] >= found[ok[k - 1]][0]]
        if not ok:
            return
        e = np.concatenate([edge, edge[-1:]]).astype(np.float64)
        spans = [(min(round(found[i][0] / MEL), len(edge) - 1), min(round(found[i][1] / MEL), len(edge))) for i in ok]
        t = _place_word_boundaries(
            e[:, 0], e[:, 1], spans,
            window=self.proc.word_boundary_window_frames, penalty=self.proc.word_boundary_penalty, min_duration=self.proc.word_boundary_min_duration_frames,
        )
        for i, (a, b) in zip(ok, t or []):
            found[i] = (a * MEL, b * MEL, found[i][2])

    @staticmethod
    def _fill(words, ends, labs, found):
        n = len(words)
        good = [i for i, r in enumerate(found) if r and r[2] > MIN_SCORE]
        shift = np.array([found[g][0] - words[g][0] for g in good])
        out = []
        for i, w in enumerate(words):
            r = found[i]
            if r and r[2] > MIN_SCORE:
                out.append([r[0], r[1]])
            else:
                x = int(np.searchsorted(good, i))
                near = shift[max(0, x - 6) : x + 6]
                s = float(np.median(near)) if len(near) else 0.0
                out.append([w[0] + s, ends[i] + s])
        prev = -1.0
        for t in out:
            t[0] = max(t[0], prev + 0.02, 0.0)
            t[1] = max(t[1], t[0] + 0.03)
            prev = t[0]
        for a, b in zip(out, out[1:]):
            a[1] = max(a[0] + 0.02, min(a[1], b[0]))
        speakable = sum(1 for x in labs if x)
        return {
            "words": [[round(a, 3), round(b, 3)] for a, b in out],
            "good": round(len(good) / speakable, 4) if speakable else 0.0,
            "shift": round(float(np.median(shift)), 3) if len(shift) else 0.0,
        }


def viterbi(lp, tg, blank):
    """CTC Viterbi (trạng thái: blank, t1, blank, t2, …). Trả về nhãn, điểm và chỉ số ký tự của từng khung."""
    T, S = len(lp), 2 * len(tg) + 1
    lab = np.full(S, blank)
    lab[1::2] = tg
    skip = np.zeros(S, bool)
    skip[3::2] = tg[1:] != tg[:-1]
    d = np.full(S, -1e9, np.float32)
    d[0], d[1] = lp[0, blank], lp[0, tg[0]]
    bp = np.zeros((T, S), np.int8)
    b, c = np.full(S, -1e9, np.float32), np.full(S, -1e9, np.float32)
    for t in range(1, T):
        b[1:] = d[:-1]
        c[2:] = d[:-2]
        c[~skip] = -1e9
        m = np.maximum(np.maximum(d, b), c)
        bp[t] = np.where(c == m, 2, np.where(b == m, 1, 0))
        d = m + lp[t, lab]
    s = S - 1 if d[-1] >= d[-2] else S - 2
    st = np.zeros(T, int)
    for t in range(T - 1, -1, -1):
        st[t] = s
        s -= int(bp[t, s])
    out = lab[st]
    return out, lp[np.arange(T), out], st // 2
