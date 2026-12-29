# syntax=docker/dockerfile:1
# HalloVN — image cho Coolify / Docker
# Cần Node ≥ 22.5 vì dùng node:sqlite có sẵn.

# Phiên bản bgutil-ytdlp-pot-provider (server + plugin pip phải khớp nhau)
ARG BGUTIL_VERSION=2.0.2

FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Mạng VPS có lúc đứt giữa chừng (ECONNRESET, vd. onnxruntime-node ~115 MB) mà npm không tự tải lại gói bị đứt:
# giữ cache npm giữa các lần build (gói đã tải không tải lại) và thử tối đa 4 lần; vẫn lỗi → dừng build.
RUN --mount=type=cache,target=/root/.npm \
    for i in 1 2 3 4; do \
      npm ci --prefer-offline && exit 0; \
      echo "npm ci lỗi (lần $i), thử lại sau $((i * 10))s…"; sleep $((i * 10)); \
    done; \
    exit 1

FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# PO token provider cho yt-dlp (chế độ script, chạy bằng Node) — dự phòng khi IP VPS bị YouTube chặn.
FROM node:24-slim AS bgutil
ARG BGUTIL_VERSION
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
# Không bắt buộc: VPS có lúc không vào được GitHub ("CONNECT tunnel failed, response 503"; npm ci của bgutil cũng
# tải bản dựng sẵn của "canvas" từ GitHub). Thử 3 lần; vẫn lỗi → image chạy KHÔNG có PO token (app tự bỏ qua),
# build lại khi GitHub vào được để có lại.
RUN ok=0; \
    for i in 1 2 3; do \
      git clone --depth 1 --single-branch --branch ${BGUTIL_VERSION} \
        https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git /opt/bgutil \
        && (cd /opt/bgutil/server && npm ci && npx tsc) && ok=1 && break; \
      echo "bgutil lỗi (lần $i), thử lại sau $((i * 10))s…"; rm -rf /opt/bgutil; sleep $((i * 10)); \
    done; \
    if [ "$ok" != 1 ]; then echo "⚠ Bỏ qua bgutil (không tải được từ GitHub)"; rm -rf /opt/bgutil; mkdir -p /opt/bgutil/server; fi

FROM node:24-slim AS runner
ARG BGUTIL_VERSION
WORKDIR /app

# yt-dlp + plugin bgutil. App tự nâng yt-dlp lúc chạy (src/lib/ytdlp.ts) → venv phải thuộc user node.
# ffmpeg: nén / cắt audio dài (podcast, video YouTube > giới hạn file của Whisper) — src/lib/audio-prep.ts
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/yt-dlp \
    && /opt/yt-dlp/bin/pip install --no-cache-dir -U "yt-dlp[default]" "bgutil-ytdlp-pot-provider==${BGUTIL_VERSION}" \
    && chown -R node:node /opt/yt-dlp
COPY --from=bgutil --chown=node:node /opt/bgutil/server /opt/bgutil/server

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_PATH=/app/data/shadow.db \
    YTDLP_PATH=/opt/yt-dlp/bin/yt-dlp \
    PATH=$PATH:/opt/yt-dlp/bin \
    BGUTIL_SERVER_HOME=/opt/bgutil/server \
    YTDLP_FALLBACK_PROXIES=http://ovpn-2:1080,http://ovpn-1:1080,http://warp-3:1080,http://warp-2:1080,http://warp-1:1080

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/content/tro-ly/articles ./content/tro-ly/articles
COPY --from=build --chown=node:node /app/content/tro-ly/laws ./content/tro-ly/laws

# SQLite nằm ở /app/data → gắn Persistent Storage (volume) vào đây trên Coolify
RUN mkdir -p /app/data && chown node:node /app/data
VOLUME ["/app/data"]

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
