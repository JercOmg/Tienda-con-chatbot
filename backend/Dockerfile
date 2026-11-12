# Imagen genérica para cualquier microservicio Node del monorepo.
# Uso: docker build --build-arg SERVICE=order-service -t nexo/order-service ./backend
FROM node:22-slim

WORKDIR /app
ENV NODE_ENV=production

# 1) Solo manifiestos: la capa de dependencias se cachea entre builds
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY api-gateway/package.json api-gateway/
COPY auth-service/package.json auth-service/
COPY customer-service/package.json customer-service/
COPY catalog-service/package.json catalog-service/
COPY order-service/package.json order-service/
COPY payment-service/package.json payment-service/
COPY notification-service/package.json notification-service/

ARG SERVICE
RUN test -n "$SERVICE" && npm ci --omit=dev --workspace=shared --workspace=${SERVICE} --no-audit --no-fund \
    && npm cache clean --force

# 2) Código fuente
COPY shared shared
COPY ${SERVICE} ${SERVICE}

WORKDIR /app/${SERVICE}
USER node
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||8000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
