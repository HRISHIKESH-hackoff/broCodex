# Build the frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY ./Frontend/package.json ./Frontend/package-lock.json ./
RUN npm ci
COPY ./Frontend/ ./
RUN npm run build

# Build the backend
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY ./Backend/package.json ./Backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --chown=node:node ./Backend/ ./
COPY --chown=node:node --from=frontend-builder /app/dist ./public

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(response => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"

USER node
CMD ["node", "server.js"]
