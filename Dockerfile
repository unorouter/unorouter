FROM oven/bun:1.5@sha256:01967713f1169462f5d7a800801b3371a1061262bb44b9425a9049cee5d8eed8 AS builder
WORKDIR /app
COPY package.json bun.lock ./
# patchedDependencies in package.json point here; bun install fails without it.
COPY patches ./patches
RUN bun install --frozen-lockfile
COPY . .
# The Docker context excludes all private env files.
RUN cp .env.public .env
ENV STANDALONE=1
ARG GIT_SHA=dev
ENV NEXT_PUBLIC_RELEASE_VERSION=$GIT_SHA
# Impressum identity: public on the site, but kept out of the public repo.
ARG NEXT_PUBLIC_LEGAL_NAME
ARG NEXT_PUBLIC_LEGAL_ADDRESS
ARG NEXT_PUBLIC_LEGAL_VAT_ID
ENV NEXT_PUBLIC_LEGAL_NAME=$NEXT_PUBLIC_LEGAL_NAME \
    NEXT_PUBLIC_LEGAL_ADDRESS=$NEXT_PUBLIC_LEGAL_ADDRESS \
    NEXT_PUBLIC_LEGAL_VAT_ID=$NEXT_PUBLIC_LEGAL_VAT_ID
ENV NEXT_DEPLOYMENT_ID=$GIT_SHA
RUN --mount=type=cache,target=/app/.next/cache \
    bun run build
# bun compile only targets the platform it runs on; each arch has its own CI runner.
RUN bun run build:server ./server
# The binary keeps its build path, Next writes its caches below it.
RUN mkdir -p /app/cache
# Browser source maps stay out of the served assets; k8s/sourcemaps.yaml uploads them to GlitchTip by
# debug id. GlitchTip only applies a map uploaded together with its minified file, so the .js go too.
RUN mkdir -p /app/sourcemaps && cd .next/static && find . \( -name '*.map' -o -name '*.js' \) -exec cp --parents {} /app/sourcemaps/ \;
# Server chunks and their maps the same way, so server stacks resolve to source lines too.
RUN mkdir -p /app/sourcemaps/server && cd .next/server && find . \( -name '*.js.map' -o -name '*.js' \) -exec cp --parents {} /app/sourcemaps/server/ \;

# CI exports this with --target chunks for R2 (scripts/upload-chunks.ts). prod stays last, the default target.
FROM scratch AS chunks
COPY --from=builder /app/.next/static/immutable /_next/static/immutable

FROM gcr.io/distroless/cc-debian12:nonroot@sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f AS prod
WORKDIR /app
ENV NODE_ENV=production
ARG GIT_SHA=dev
ENV NEXT_DEPLOYMENT_ID=$GIT_SHA
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
# Longer than cloudflared's 90 s idle pool; Next's 5 s default would 502 on a reused connection.
ENV KEEP_ALIVE_TIMEOUT=255000
COPY --from=builder --chown=nonroot:nonroot /app/server ./server
COPY --from=builder --chown=nonroot:nonroot /app/cache ./.next/standalone/.next/cache
COPY --from=builder --chown=nonroot:nonroot /app/sourcemaps ./sourcemaps
EXPOSE 3000
ENTRYPOINT ["./server"]
