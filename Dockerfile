# The Ocelot site and app on the VPS: build Next.js, then run the standalone server.
# NEXT_PUBLIC_* values are baked into the build, so they come in as build args (see .github/workflows/deploy.yml).
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL=https://joinocelot.com
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node /app/.next/standalone ./
COPY --from=build --chown=node /app/.next/static ./.next/static
COPY --from=build --chown=node /app/public ./public
# Turns emails on (deploy/README.md, Emails). Copied out by hand, once.
COPY --from=build /app/deploy/emails.sh ./emails.sh
COPY --from=build /app/deploy/bot-check.sh ./bot-check.sh
USER node
EXPOSE 3000
CMD ["node", "server.js"]
