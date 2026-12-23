FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include=dev
COPY backend/ backend/
RUN npm run build:backend
ENV NODE_ENV=production
USER node
WORKDIR /app/backend
CMD ["sh", "-c", "npm run db:deploy && exec node dist/main.js"]
