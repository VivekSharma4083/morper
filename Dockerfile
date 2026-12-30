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
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build --chown=node:node /app/.local ./.local
COPY src/films.json src/season.ts ./src/
COPY engine/ engine/
COPY package.json sources.mjs server.mjs ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
