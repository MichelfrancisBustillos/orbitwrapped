# OrbitWrapped: the web app and its video renderer.
FROM node:22-bookworm-slim

LABEL org.opencontainers.image.title="OrbitWrapped" \
      org.opencontainers.image.description="Turns a year of reading in BookOrbit into a one-minute video" \
      org.opencontainers.image.source="https://github.com/MichelfrancisBustillos/orbitwrapped"

ARG HYPERFRAMES_VERSION=0.10.77
ARG CHROME_VERSION=158.0.8127.107
ARG FFMPEG_RELEASE=https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-08-31-13-27
ARG FFMPEG_BUILD=ffmpeg-n8.1.2-50-g1a748fe2cd
ARG FFMPEG_SHA256=c733b4b2951e5957e15505f788b2c65a7a41b6da4b289e295852cc38079b4d2b

# No usage data leaves the container.
ENV HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 CONTAINER=true PUPPETEER_SKIP_DOWNLOAD=true

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl unzip xz-utils fontconfig fonts-liberation fonts-noto-core fonts-noto-color-emoji \
      libgbm1 libnss3 libatk-bridge2.0-0 libdrm2 libxcomposite1 libxdamage1 libxrandr2 \
      libcups2 libasound2 libpangocairo-1.0-0 libxshmfence1 libxkbcommon0 libxfixes3 libegl1 libgles2 \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL -o /tmp/ffmpeg.tar.xz "$FFMPEG_RELEASE/$FFMPEG_BUILD-linux64-gpl-8.1.tar.xz" \
    && echo "$FFMPEG_SHA256  /tmp/ffmpeg.tar.xz" | sha256sum -c - \
    && tar -xJf /tmp/ffmpeg.tar.xz -C /usr/local/bin --strip-components=2 --wildcards '*/bin/ffmpeg' '*/bin/ffprobe' \
    && rm /tmp/ffmpeg.tar.xz

RUN npx --yes @puppeteer/browsers install chrome-headless-shell@${CHROME_VERSION} --path /opt/chrome \
    && ln -s "$(find /opt/chrome -name chrome-headless-shell -type f)" /usr/local/bin/chrome-headless-shell \
    && chrome-headless-shell --version

ENV PRODUCER_HEADLESS_SHELL_PATH=/usr/local/bin/chrome-headless-shell \
    PUPPETEER_EXECUTABLE_PATH=/usr/local/bin/chrome-headless-shell

# Lets the browser find an NVIDIA driver that Docker adds to the container. It does nothing without one.
RUN mkdir -p /usr/share/glvnd/egl_vendor.d \
    && echo '{"file_format_version":"1.0.0","ICD":{"library_path":"libEGL_nvidia.so.0"}}' > /usr/share/glvnd/egl_vendor.d/10_nvidia.json

RUN npm install -g hyperframes@${HYPERFRAMES_VERSION}

# Themes can come from anyone, so nothing in a video may reach the network while it is created. The renderer sends everything
# through a proxy of its own that refuses the listed addresses, which are all of them. The second proxy doesn't exist, so names
# are never looked up either. The renderer's own checks for updates are off.
ENV PRODUCER_RESTRICT_PAGE_NETWORK=true \
    PRODUCER_NON_PUBLIC_CIDRS=0.0.0.0/0,::/0 \
    HYPERFRAMES_CAPTURE_PROXY=http://127.0.0.1:9 \
    HYPERFRAMES_NO_UPDATE_CHECK=1

WORKDIR /app
COPY package.json ./
COPY assets ./assets
COPY music ./music
COPY themes ./themes
COPY web ./web
COPY src ./src

RUN mkdir /data /themes /music && chown node:node /data /themes /music
VOLUME /data
USER node
# SQLite support in Node 22 still prints an "experimental" warning.
ENV NODE_ENV=production NODE_OPTIONS=--disable-warning=ExperimentalWarning
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD curl -fsS http://localhost:${PORT:-8080}/healthz || exit 1
CMD ["node", "src/server.ts"]
