# syntax=docker/dockerfile:1

FROM --platform=$BUILDPLATFORM node:26-bookworm-slim AS frontend
WORKDIR /repo
COPY package.json package-lock.json ./
COPY content/package.json content/
COPY cv/package.json cv/
COPY src/frontend/package.json src/frontend/
COPY tests/e2e/package.json tests/e2e/
RUN npm ci
COPY content content
COPY cv/output cv/output
COPY src/frontend src/frontend
# Both values end up in static files, so they belong to the build. The address turns on canonical URLs, link previews and
# the sitemap. VITE_ANALYTICS=off builds a site that sends no usage events.
ARG VITE_SITE_URL=
ARG VITE_ANALYTICS=on
RUN npm run content && npm run build -w src/frontend

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
ARG TARGETARCH
WORKDIR /repo
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY src/backend/Portfolio.Api/Portfolio.Api.csproj src/backend/Portfolio.Api/
RUN dotnet restore src/backend/Portfolio.Api -a $TARGETARCH -p:PublishReadyToRun=true
COPY src/backend/Portfolio.Api src/backend/Portfolio.Api
# ReadyToRun compiles ahead of time, so a replica that starts from zero spends less time in the JIT compiler.
RUN dotnet publish src/backend/Portfolio.Api -a $TARGETARCH -c Release --no-restore --no-self-contained \
    -p:PublishReadyToRun=true -p:DebugType=none -o /app

# Chiseled: no shell and no package manager, and it runs as a non-root user. There is no HEALTHCHECK because nothing in
# the image could run it; the platform probes /health/live.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-composite
WORKDIR /app
COPY --from=backend /app .
COPY --from=frontend /repo/src/frontend/dist wwwroot
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Portfolio.Api.dll"]
