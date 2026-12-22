# Canh từng từ phụ đề theo audio — chạy riêng trên VPS, app gọi qua ALIGN_URL. Cách dựng: README.md
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir torch==2.16.0 --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir transformers==5.27.1 num2words==0.5.14 numpy==2.5.5
RUN python -c "from huggingface_hub import snapshot_download as d; d('oliverguhr/wav2vec2-base-german-cv9', revision='e3c2cb317c771e7fbbdfbf20be6017b8e65b232d', local_dir='/model', allow_patterns=['config.json','model.safetensors','vocab.json','tokenizer_config.json','special_tokens_map.json','added_tokens.json'])"
WORKDIR /srv
COPY align.py server.py ./
ENV HF_HUB_OFFLINE=1 PYTHONUNBUFFERED=1
RUN useradd -r align
USER align
HEALTHCHECK --interval=60s --timeout=5s --start-period=90s CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8080/health', timeout=4)"
CMD ["python", "server.py"]
