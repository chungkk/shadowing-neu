"""Canh từng từ của phụ đề theo audio (CTC forced alignment, wav2vec2 tiếng Đức). Chữ giữ nguyên, chỉ đổi giờ.

align(model, audio_path, words, breaks) -> {"words": [[start, end], ...], "good": tỉ lệ từ canh chắc chắn}
"""
import re
import subprocess

import numpy as np
import torch
from num2words import num2words
from transformers import Wav2Vec2CTCTokenizer, Wav2Vec2ForCTC

MODEL = "oliverguhr/wav2vec2-base-german-cv9"  # MIT
SR = 16000
HOP = 320
FR = HOP / SR  # 20 ms / khung
WIN, PAD = 20, 2  # giây: nghe từng khúc 20 s, đệm 2 s mỗi bên
SPAN = 45  # giây: canh từng cụm câu ~45 s
SLACK = 4  # giây: chữ được lệch tối đa chừng này so với giờ cũ
MIN_SCORE = -1.5  # điểm trung bình dưới mức này = không chắc → suy từ các từ quanh nó
CTC_BIAS = 0.02  # CTC báo đầu từ trễ khoảng 1 khung
ACCENTS = {"é": "e", "è": "e", "ê": "e", "á": "a", "à": "a", "â": "a", "ç": "c", "ñ": "n", "ı": "i", "í": "i", "ó": "o", "ô": "o", "ş": "s", "ć": "c", "č": "c", "ß": "ss"}


class Aligner:
    def __init__(self, device="cpu", path=MODEL):
        self.device = device
        self.model = Wav2Vec2ForCTC.from_pretrained(path).eval().to(device)
        tok = Wav2Vec2CTCTokenizer.from_pretrained(path)
        n = self.model.config.vocab_size
        self.vocab = {k: v for k, v in tok.get_vocab().items() if v < n}
        self.blank = tok.pad_token_id
        self.sep = self.vocab["|"]
        self.star = n  # nhãn "bất kỳ": nhạc, tiếng động, lời không có trong phụ đề

    def emissions(self, path):
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True
        ).stdout
        x = np.frombuffer(raw, dtype=np.float32)
        n = len(x)
        if n < SR:
            raise ValueError("audio quá ngắn")
        out = []
        for s in range(0, n, WIN * SR):
            b, e = max(0, s - PAD * SR), min(n, s + (WIN + PAD) * SR)
            y = x[b:e]
            if len(y) < SR:
                y = np.pad(y, (0, SR - len(y)))
            y = (y - y.mean()) / np.sqrt(y.var() + 1e-7)
            with torch.inference_mode():
                lp = self.model(torch.from_numpy(y)[None].to(self.device)).logits[0].log_softmax(-1).cpu().numpy()
            f0 = (s - b) // HOP
            k = int(np.ceil((min(n, s + WIN * SR) - s) / HOP))
            z = lp[f0 : f0 + k]
            if len(z) < k:
                z = np.concatenate([z, np.repeat(lp[-1:], k - len(z), 0)])
            out.append(z.astype(np.float16))
        return np.concatenate(out)

    def labels(self, w):
        w = w.lower().replace("€", " euro").replace("%", " prozent").replace("&", " und ").replace("’", "'")
        w = re.sub(r"\d[\d.,]*\d\.?|\d\.?", _number, w)
        for a, b in ACCENTS.items():
            if a not in self.vocab:
                w = w.replace(a, b)
        return [self.vocab[c] for c in w if c.isalpha() and c in self.vocab]

    def align(self, path, words, breaks):
        """words: [[start, text, end|None]]; breaks: chỉ số từ mở đầu mỗi câu (tăng dần, bắt đầu bằng 0)."""
        return self.align_emissions(self.emissions(path), words, breaks)

    def align_emissions(self, em, words, breaks):
        n = len(words)
        ends = [w[2] if w[2] is not None else min(words[i + 1][0] if i + 1 < n else w[0] + 0.5, w[0] + 1.5) for i, w in enumerate(words)]
        labs = [self.labels(w[1]) for w in words]
        sents = [(a, (breaks[i + 1] if i + 1 < len(breaks) else n) - 1) for i, a in enumerate(breaks)]
        found = [None] * n
        k = 0
        while k < len(sents):
            j = k
            while j + 1 < len(sents) and ends[sents[j + 1][1]] - words[sents[k][0]][0] < SPAN:
                j += 1
            # Thêm 1 câu mỗi bên làm ngữ cảnh → mép cửa sổ không rơi vào câu đang canh
            a, b = max(0, k - 1), min(len(sents) - 1, j + 1)
            f0 = max(0, int((words[sents[a][0]][0] - SLACK) / FR))
            f1 = min(len(em), int((ends[sents[b][1]] + SLACK) / FR))
            tg, own = [self.star], [-1]
            for s in range(a, b + 1):
                for w in range(sents[s][0], sents[s][1] + 1):
                    if not labs[w]:
                        continue
                    if own[-1] != -1:
                        tg.append(self.sep)
                        own.append(-2)
                    tg += labs[w]
                    own += [w] * len(labs[w])
                if tg[-1] != self.star:
                    tg.append(self.star)
                    own.append(-1)
            e = em[f0:f1].astype(np.float32)
            if len(tg) > 2 and len(e) > len(tg) * 1.05 + 5:
                star = np.maximum(np.maximum(e[:, self.blank], e[:, self.sep]), -1.5)[:, None]
                self._collect(np.concatenate([e, star], 1), tg, own, f0, sents[k][0], sents[j][1], found)
            k = j + 1
        return self._fill(words, ends, labs, found)

    def _collect(self, lp, tg, own, f0, lo, hi, found):
        lab, score, pos = viterbi(lp, np.array(tg), self.blank)
        per = {}
        for f in np.nonzero(lab != self.blank)[0]:
            w = own[pos[f]]
            if lo <= w <= hi and w >= 0:
                per.setdefault(w, {}).setdefault(pos[f], []).append((f, score[f]))
        for w, chars in per.items():
            fs = [f for c in chars.values() for f, _ in c]
            found[w] = ((f0 + min(fs)) * FR, (f0 + max(fs) + 1) * FR, float(np.mean([max(s for _, s in c) for c in chars.values()])))

    @staticmethod
    def _fill(words, ends, labs, found):
        n = len(words)
        good = [i for i, r in enumerate(found) if r and r[2] > MIN_SCORE]
        shift = np.array([found[g][0] - words[g][0] for g in good])
        out = []
        for i, w in enumerate(words):
            r = found[i]
            if r and r[2] > MIN_SCORE:
                out.append([r[0] - CTC_BIAS, r[1]])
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


def _number(m):
    s = m.group(0)
    try:
        ordinal = s.endswith(".") and len(s) <= 3
        s = s.rstrip(".")
        if re.fullmatch(r"\d{1,3}(\.\d{3})+", s):
            s = s.replace(".", "")
        if "," in s:
            return " " + num2words(float(s.replace(",", ".")), lang="de") + " "
        if re.fullmatch(r"(1[1-9]|20)\d\d", s):
            return " " + num2words(int(s), lang="de", to="year") + " "
        return " " + num2words(int(s), lang="de", to="ordinal" if ordinal else "cardinal") + " "
    except Exception:
        return " "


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
