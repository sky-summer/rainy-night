# syntax=docker/dockerfile:1
# 雨夜便利店 · 生产镜像（单进程、无构建步骤，仅需 ws 一个依赖）
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    MAX_PLAYERS=120 \
    MAX_CONN_PER_IP=8 \
    TRUST_PROXY=0
WORKDIR /app

# 只拷贝运行所需文件，保持镜像最小
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY server ./server
COPY shared ./shared
COPY public ./public
COPY scripts ./scripts

# 运行时唯一可写目录（compose 用命名卷挂载；玩家档案 profiles.json + 最近聊天 chat.json）
RUN mkdir -p /app/data && chown node:node /app/data

# node:22-alpine 自带非 root 用户 node（uid 1000）
USER node
EXPOSE 3000

# 内存上限对齐 2C2G 小机器（容器内存限制 256M 时仍留有余量）
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1 || exit 1

CMD ["node", "--max-old-space-size=384", "server/index.js"]
