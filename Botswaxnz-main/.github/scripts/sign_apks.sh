#!/usr/bin/env bash
# Collect the APKs a build produced and make sure every one is signed (installable).
# Already signed APKs (debug builds) are copied as they are; unsigned ones (release builds)
# are zip-aligned and signed. A fixed key can be supplied with the APK_KEYSTORE_* secrets.
set -euo pipefail

ROOT="${PROJECT_ROOT:?PROJECT_ROOT is required}"
VARIANT="${VARIANT:-debug}"
OUT="$GITHUB_WORKSPACE/out"
mkdir -p "$OUT"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
find_apksigner() {
  find "$SDK/build-tools" -name apksigner -type f 2>/dev/null | sort -V | tail -1 || true
}
APKSIGNER="$(find_apksigner)"
if [ -z "$APKSIGNER" ] && command -v sdkmanager >/dev/null 2>&1; then
  sdkmanager --install "build-tools;34.0.0" >/dev/null 2>&1 || true
  APKSIGNER="$(find_apksigner)"
fi
if [ -z "$APKSIGNER" ]; then
  echo "::error::apksigner tidak ditemukan di Android build-tools."
  exit 1
fi
ZIPALIGN="$(dirname "$APKSIGNER")/zipalign"

mapfile -t FOUND < <(find "$ROOT" -type f -name '*.apk' \
  \( -path '*/build/outputs/apk/*' -o -path '*/flutter-apk/*' \) \
  -not -path '*/androidTest/*' -not -path '*/node_modules/*' | sort)

SELECTED=()
for f in "${FOUND[@]}"; do
  tail_path="$(basename "$(dirname "$f")")/$(basename "$f")"
  case "${tail_path,,}" in
    *"$VARIANT"*) SELECTED+=("$f") ;;
  esac
done
if [ "${#SELECTED[@]}" -eq 0 ]; then
  SELECTED=("${FOUND[@]}")
fi
if [ "${#SELECTED[@]}" -eq 0 ]; then
  echo "::error::Build selesai tetapi tidak ada file APK yang dihasilkan. Module yang dipilih mungkin bukan aplikasi."
  exit 1
fi

KS="$RUNNER_TEMP/signing.jks"
KS_READY=0
ensure_keystore() {
  [ "$KS_READY" -eq 1 ] && return 0
  if [ -n "${KEYSTORE_B64:-}" ]; then
    echo "$KEYSTORE_B64" | base64 -d > "$KS"
    KS_PASS="${KEYSTORE_PASSWORD:?Secret APK_KEYSTORE_PASSWORD wajib diisi}"
    KS_ALIAS="${KEY_ALIAS:?Secret APK_KEY_ALIAS wajib diisi}"
  else
    KS_PASS="botswaxnz-ci"
    KS_ALIAS="botswaxnz"
    keytool -genkeypair -keystore "$KS" -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass "$KS_PASS" -keypass "$KS_PASS" -dname "CN=BOTSWAXNZ, O=BOTSWAXNZ" >/dev/null 2>&1
  fi
  KS_READY=1
}

n=0
for apk in "${SELECTED[@]}"; do
  name="$(basename "$apk")"
  name="${name/-unsigned/}"
  dest="$OUT/$name"
  if [ -e "$dest" ]; then
    n=$((n + 1))
    dest="$OUT/$n-$name"
  fi
  if "$APKSIGNER" verify "$apk" >/dev/null 2>&1; then
    echo "Sudah bertanda tangan: $name"
    cp "$apk" "$dest"
  else
    echo "Menandatangani: $name"
    ensure_keystore
    aligned="$RUNNER_TEMP/aligned-$RANDOM.apk"
    "$ZIPALIGN" -p -f 4 "$apk" "$aligned" || cp "$apk" "$aligned"
    "$APKSIGNER" sign --ks "$KS" --ks-key-alias "$KS_ALIAS" \
      --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --out "$dest" "$aligned"
    rm -f "$aligned"
  fi
done

# Prefer the universal APK when the build was split per ABI, and cap the number of files sent.
mapfile -t OUTS < <(find "$OUT" -maxdepth 1 -name '*.apk' | sort)
if [ "${#OUTS[@]}" -gt 1 ]; then
  mapfile -t UNIVERSAL < <(printf '%s\n' "${OUTS[@]}" | grep -i universal || true)
  if [ "${#UNIVERSAL[@]}" -gt 0 ]; then
    for f in "${OUTS[@]}"; do
      printf '%s\n' "${UNIVERSAL[@]}" | grep -qxF "$f" || rm -f "$f"
    done
  fi
fi
ls -S "$OUT"/*.apk | tail -n +5 | xargs -r rm -f

echo "APK siap:"
ls -lh "$OUT"
