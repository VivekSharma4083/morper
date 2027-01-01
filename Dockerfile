FROM node:24-bookworm-slim AS vision
WORKDIR /models
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl
ARG GGUF=https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/resolve/b9e4379657e1450d04d02eec8e345667265b0a00
RUN curl -fsSL --retry 3 "$GGUF/SmolVLM-256M-Instruct-Q8_0.gguf" -o cloud.gguf && \
    echo "2a31195d3769c0b0fd0a4906201666108834848db768af11de1d2cef7cd35e65  cloud.gguf" | sha256sum --check
RUN curl -fsSL --retry 3 "$GGUF/mmproj-SmolVLM-256M-Instruct-Q8_0.gguf" -o cloud-projector.gguf && \
    echo "7e943f7c53f0382a6fc41b6ee0c2def63ba4fded9ab8ed039cc9e2ab905e0edd  cloud-projector.gguf" | sha256sum --check
RUN curl -fsSL --retry 3 "https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/657e078c94084481950a2d555a941481f715536b/LFM2.5-350M-Q4_K_M.gguf" -o discussion.gguf && \
    echo "7e6f72643caafc9a68256686638c4d7916f2cec76d1df478d4c3ddcd95a6aed4  discussion.gguf" | sha256sum --check
RUN curl -fsSL --retry 3 https://github.com/ggml-org/llama.cpp/releases/download/b13759/llama-b13759-bin-ubuntu-x64.tar.gz -o /tmp/llama.tgz && \
    echo "4971de8851e40a2cc83d5ef77eac2f8757a36dfe4aea43cddb50bfc48c9b08f9  /tmp/llama.tgz" | sha256sum --check && \
    mkdir runtime && tar -xzf /tmp/llama.tgz --strip-components=1 -C runtime

FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV ONNXRUNTIME_NODE_INSTALL=skip
COPY package*.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY tsconfig.json index.html vite.config.mjs sources.mjs ./
COPY src/ src/
COPY engine/ engine/
COPY public/ public/
RUN npm run build:hosted && npm prune --omit=dev --no-audit --no-fund
# Warm the small embedding model so fresh replicas can build guides immediately.
RUN node --input-type=module -e "import {encode} from './engine/encoder.mjs'; await encode(['Morper'])"

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production MORPER_COMPACT_VISION=1
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libssl3 ca-certificates
COPY --from=vision /models ./.local/writer
RUN LD_LIBRARY_PATH=/app/.local/writer/runtime .local/writer/runtime/llama-server --version
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build --chown=node:node /app/.local ./.local
COPY src/films.json src/season.ts src/relationships.ts ./src/
COPY engine/ engine/
COPY package.json sources.mjs server.mjs ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
