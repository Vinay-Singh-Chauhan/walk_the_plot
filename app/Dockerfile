# syntax=docker/dockerfile:1

# Build: pnpm (version from package.json "packageManager") on Node 22.
FROM node:22-alpine AS build
WORKDIR /app
RUN npm install --global corepack@latest && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .
# Public build-time settings only. Never pass a secret as a VITE_* variable.
ARG VITE_API_BASE=
ARG VITE_USE_MOCKS=false
# Public web client ID; empty hides Google sign-in.
ARG VITE_GOOGLE_CLIENT_ID=
ENV VITE_API_BASE=$VITE_API_BASE \
    VITE_USE_MOCKS=$VITE_USE_MOCKS \
    VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
# Tests import ../contracts, which is outside this build context, so type checks run in CI instead.
RUN pnpm exec vite build

# Serve: static files plus the /api proxy to the server container.
# Runs as the unprivileged nginx user (uid 101) on port 8080, never as root.
FROM nginxinc/nginx-unprivileged:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# The base image already runs as nginx; saying it here keeps scanners and future edits honest.
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
