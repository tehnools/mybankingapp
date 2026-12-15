FROM node:26-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install
COPY nitro.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3030
ENV NITRO_PRESET=node-server
COPY --from=builder /app/.output ./.output
EXPOSE 3030
CMD ["node", ".output/server/index.mjs"]
