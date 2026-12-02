FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npx prisma generate && npm run build
RUN npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-pip openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY integrations/requirements.txt ./integrations/requirements.txt
RUN python3 -m pip install --no-cache-dir --break-system-packages -r integrations/requirements.txt
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY integrations ./integrations
ENV NODE_ENV=production
ENV FITATU_PYTHON=python3
ENV PORT=3001
USER node
EXPOSE 3001
CMD ["node", "dist/index.js"]
