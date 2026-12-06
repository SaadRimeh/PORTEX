FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl libstdc++
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --workspace=@portex/backend --include-workspace-root=false
COPY backend backend
RUN npm run db:generate -w backend && npm run build -w backend

FROM node:24-alpine AS runtime
ENV APP_RUNTIME=production
WORKDIR /app
RUN apk add --no-cache openssl libstdc++ \
    && addgroup -S portex \
    && adduser -S -G portex -h /app portex
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --workspace=@portex/backend --include-workspace-root=false --omit=dev && npm cache clean --force
COPY --from=build /app/backend/dist backend/dist
COPY --from=build /app/backend/prisma backend/prisma
COPY --from=build /app/node_modules/.prisma node_modules/.prisma
COPY --from=build /app/node_modules/@prisma node_modules/@prisma
RUN mkdir -p /app/uploads && chown -R portex:portex /app
USER portex
EXPOSE 3000
CMD ["node", "backend/dist/src/server.js"]
