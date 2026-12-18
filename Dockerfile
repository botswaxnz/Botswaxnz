# RYEEENZYXNZ BOT image: Node for the bot, plus JDK 17, Gradle and the Android SDK for the APK builder.
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends openjdk-17-jdk-headless unzip curl ca-certificates git \
 && rm -rf /var/lib/apt/lists/* \
 && ln -s "$(dirname "$(dirname "$(readlink -f "$(which javac)")")")" /opt/java

ENV JAVA_HOME=/opt/java \
    ANDROID_HOME=/opt/android-sdk \
    ANDROID_SDK_ROOT=/opt/android-sdk

# Gradle (fallback for projects without a wrapper; projects with gradlew use their own)
ARG GRADLE_VERSION=8.9
RUN curl -fsSL "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip" -o /tmp/gradle.zip \
 && unzip -q /tmp/gradle.zip -d /opt && mv "/opt/gradle-${GRADLE_VERSION}" /opt/gradle && rm /tmp/gradle.zip

# Android SDK: command-line tools, platform 34, build-tools 34 (apksigner, zipalign), licenses accepted
RUN mkdir -p "$ANDROID_HOME/cmdline-tools" \
 && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip" -o /tmp/clt.zip \
 && unzip -q /tmp/clt.zip -d "$ANDROID_HOME/cmdline-tools" \
 && mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest" \
 && rm /tmp/clt.zip \
 && (yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null) \
 && "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-34" "platforms;android-35" "build-tools;34.0.0" >/dev/null

# Create the unprivileged build account before installing the toolchain.
RUN useradd -m -u 1001 builder

# Flutter SDK for automatic Flutter project detection and APK compilation.
RUN git clone --depth 1 --branch stable https://github.com/flutter/flutter.git /opt/flutter \
 && /opt/flutter/bin/flutter config --no-analytics \
 && /opt/flutter/bin/flutter precache --android \
 && chown -R builder:builder /opt/flutter
ENV FLUTTER_ROOT=/opt/flutter

# Unprivileged user that runs every Gradle build (the bot itself keeps its secrets out of its reach)
RUN chown -R builder:builder "$ANDROID_HOME"

WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

ENV NODE_ENV=production
CMD ["npm", "start"]
