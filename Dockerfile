FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend ./backend
COPY database ./database
COPY shared ./shared
COPY frontend ./frontend
COPY scripts ./scripts
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production DATA_DIR=/data NOTENEST_CONTAINER=1 PORT=3000
WORKDIR /app
COPY --from=build /app /app
EXPOSE 3000
CMD ["node","backend/server.js","--hosted"]
