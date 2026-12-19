#!/usr/bin/env bash
# Prepare projects before Gradle runs: install JS dependencies, create missing android/ folders,
# sync Capacitor, add the Cordova platform, or scaffold Flutter's android/ folder.
set -euo pipefail

KIND="${KIND:?KIND is required}"
ROOT="${PROJECT_ROOT:?PROJECT_ROOT is required}"
PM="${PACKAGE_MANAGER:-npm}"

cd "$ROOT"

install_deps() {
  [ -f package.json ] || return 0
  echo "::group::Install JS dependencies ($PM)"
  case "$PM" in
    yarn)
      corepack enable
      yarn install --immutable || yarn install --frozen-lockfile || yarn install
      ;;
    pnpm)
      corepack enable
      pnpm install --frozen-lockfile || pnpm install --no-frozen-lockfile
      ;;
    *)
      if [ -f package-lock.json ] || [ -f npm-shrinkwrap.json ]; then
        npm ci --no-audit --no-fund || npm install --no-audit --no-fund --legacy-peer-deps
      else
        npm install --no-audit --no-fund --legacy-peer-deps
      fi
      ;;
  esac
  echo "::endgroup::"
}

has_script() {
  node -e "process.exit(((require('./package.json').scripts) || {})['$1'] ? 0 : 1)"
}

run_pkg_script() {
  case "$PM" in
    yarn) yarn run "$1" ;;
    pnpm) pnpm run "$1" ;;
    *) npm run "$1" ;;
  esac
}

flutter_scaffold() {
  if [ ! -f android/app/build.gradle ] && [ ! -f android/app/build.gradle.kts ]; then
    echo "Folder android/ belum ada, dibuat dengan flutter create"
    NAME="$(sed -n 's/^name:[[:space:]]*\([A-Za-z0-9_]*\).*/\1/p' pubspec.yaml | head -1)"
    flutter create --platforms=android --project-name "${NAME:-app}" .
  fi
}

rn_prepare() {
  install_deps
  if [ ! -f android/settings.gradle ] && [ ! -f android/settings.gradle.kts ]; then
    if node -e "const p=require('./package.json');const d={...p.dependencies,...p.devDependencies};process.exit(d.expo?0:1)"; then
      echo "Folder android/ belum ada, dibuat dengan expo prebuild"
      npx expo prebuild --platform android --no-install
    else
      echo "::error::Folder android/ tidak ditemukan dan ini bukan project Expo. Sertakan folder android/ di ZIP."
      exit 1
    fi
  fi
}

capacitor_prepare() {
  install_deps
  if has_script build; then
    echo "::group::Build web assets"
    run_pkg_script build
    echo "::endgroup::"
  fi
  if [ ! -d android ]; then
    echo "Folder android/ belum ada, dibuat dengan cap add android"
    CORE_VERSION="$(node -p "require('@capacitor/core/package.json').version")"
    [ -d node_modules/@capacitor/android ] || npm install --no-save --no-audit --no-fund "@capacitor/android@${CORE_VERSION}"
    npx cap add android
  fi
  npx cap sync android
}

cordova_prepare() {
  install_deps
  npm install -g cordova --no-audit --no-fund
  if [ ! -d platforms/android ]; then
    cordova platform add android
  fi
}

case "$KIND" in
  flutter) flutter_scaffold ;;
  react-native) rn_prepare ;;
  capacitor) capacitor_prepare ;;
  cordova) cordova_prepare ;;
  *) echo "Tidak ada langkah persiapan untuk project $KIND" ;;
esac
