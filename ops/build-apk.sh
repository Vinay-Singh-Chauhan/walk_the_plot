#!/usr/bin/env bash
# Build, sign and check the release APK (A3).
#
#   VITE_API_BASE=https://walk.example.org ops/build-apk.sh             # build + verify only
#   VITE_API_BASE=https://walk.example.org ops/build-apk.sh --publish   # also copy to app/public/download/
#   ops/build-apk.sh --allow-no-api-base                                # local check without a domain
#
# Signing: env WTP_KEYSTORE_FILE / WTP_KEYSTORE_PASSWORD / WTP_KEY_ALIAS / WTP_KEY_PASSWORD, or
# ~/.walk-the-plot/keystore.properties (outside the repo, chmod 600). See app/android/app/build.gradle.
# Never prints a password. Fails if the APK is unsigned, debuggable, allows cleartext, or contains
# anything that looks like a Sarvam key or an .env file.
#
# --publish copies the APK to app/public/download/walk-the-plot.apk plus walk-the-plot.json (both
# gitignored) so the next web build serves them at /download/. To serve from the VPS without
# rebuilding the web image, see ops/README.md, "Publish the APK".
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/app"
publish="false"
allow_no_api_base="false"
for arg in "$@"; do
  case "$arg" in
    --publish) publish="true" ;;
    --allow-no-api-base) allow_no_api_base="true" ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

log() { printf '[build-apk] %s\n' "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
[[ -d "$ANDROID_HOME" ]] || die "Android SDK not found at $ANDROID_HOME (set ANDROID_HOME)"
BUILD_TOOLS="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d -name '[0-9]*' | sort -V | tail -1)"
[[ -x "$BUILD_TOOLS/apksigner" ]] || die "apksigner not found under $ANDROID_HOME/build-tools"
APKSIGNER="$BUILD_TOOLS/apksigner"
AAPT2="$BUILD_TOOLS/aapt2"

# Signing material must exist before we spend minutes building.
if [[ -z "${WTP_KEYSTORE_FILE:-}" ]]; then
  props="$HOME/.walk-the-plot/keystore.properties"
  [[ -f "$props" ]] || die "no signing config: set WTP_KEYSTORE_* or create $props (see ops/README.md)"
  perms="$(stat -c '%a' "$props")"
  [[ "$perms" == "600" || "$perms" == "400" ]] || die "$props must be chmod 600 (is $perms)"
  case "$(realpath "$props")" in "$ROOT"/*) die "keystore.properties must live outside the repo" ;; esac
fi

# The app calls the API at VITE_API_BASE; inside the APK a relative URL would point at https://localhost.
api_base="${VITE_API_BASE:-}"
if [[ -z "$api_base" ]]; then
  [[ "$allow_no_api_base" == "true" ]] || die "set VITE_API_BASE=https://<domain> (or pass --allow-no-api-base for a local check)"
  log "WARNING: VITE_API_BASE is empty; this APK cannot reach the server. Do not publish it."
  [[ "$publish" == "false" ]] || die "--publish needs VITE_API_BASE"
else
  [[ "$api_base" == https://* ]] || die "VITE_API_BASE must be https://"
fi

# Only the first case, in the two bundled languages, ships inside the APK. Every other pack comes from
# VITE_API_BASE when it is played; all 57 would make the download several times larger.
bundled_packs="gayab-ghanti-hi,gayab-ghanti-demo-hi,gayab-ghanti-en,gayab-ghanti-demo-en"

log "web build (mocks off)"
cd "$APP"
[[ -d node_modules ]] || pnpm install --frozen-lockfile
VITE_USE_MOCKS=false VITE_API_BASE="$api_base" VITE_BUNDLED_PACKS="$bundled_packs" pnpm build
for dir in dist/packs/*/; do
  case ",$bundled_packs," in *",$(basename "$dir"),"*) ;; *) rm -rf "$dir" ;; esac
done
# The service-worker mock is only for pnpm dev:mock; keep it out of the APK.
rm -f dist/mockServiceWorker.js
# Never ship a previously published APK inside the APK.
rm -rf dist/download

log "capacitor sync"
npx cap sync android

log "gradle assembleRelease"
cd "$APP/android"
./gradlew --no-daemon -q clean assembleRelease

APK_DIR="$APP/android/app/build/outputs/apk/release"
APK="$APK_DIR/app-release.apk"
[[ -f "$APK" ]] || die "no signed APK at $APK (found: $(ls "$APK_DIR" 2>/dev/null | tr '\n' ' '))"

log "apksigner verify"
signer_out="$("$APKSIGNER" verify --verbose --print-certs "$APK")" || die "apksigner verification failed"
grep -E 'Verified using v2 scheme.*true|Signer.*certificate (DN|SHA-256)' <<<"$signer_out" >&2 || die "APK is not v2-signed"
case "$signer_out" in *"CN=Android Debug"*) die "APK is signed with the debug key" ;; esac

log "checking the APK for secrets and debug settings"
if unzip -l "$APK" | awk '{print $4}' | grep -E '(^|/)\.env($|\.)'; then die ".env file inside the APK"; fi
# Write the strings to a file first: grep -q on a pipe exits early, and with pipefail the SIGPIPE
# upstream would turn a real match into "no match".
strings_file="$(mktemp)"
trap 'rm -f "$strings_file"' EXIT
unzip -p "$APK" | strings -n 8 >"$strings_file"
# A key starts at a word boundary ("mask_stroke..." in Android resources is not a key).
if grep -E -c '(^|[^A-Za-z0-9])sk_[A-Za-z0-9_]{20,}|SARVAM_API_KEY' "$strings_file" >/dev/null; then die "something that looks like a Sarvam key is inside the APK"; fi
manifest="$("$AAPT2" dump xmltree --file AndroidManifest.xml "$APK")"
# aapt2 prints booleans as =true/=false (older builds: (type 0x12)0xffffffff / 0x0).
if grep -E 'debuggable\(0x[0-9a-f]+\)=(true|\(type 0x12\)0xffffffff)' <<<"$manifest"; then die "APK is debuggable"; fi
grep -E -q 'usesCleartextTraffic\(0x[0-9a-f]+\)=(false|\(type 0x12\)0x0)' <<<"$manifest" || die "cleartext traffic is not disabled"
grep -E -q 'allowBackup\(0x[0-9a-f]+\)=(false|\(type 0x12\)0x0)' <<<"$manifest" || die "backup is not disabled"
grep -q 'networkSecurityConfig' <<<"$manifest" || die "network security config missing"

badging="$("$AAPT2" dump badging "$APK")"
badging="${badging%%$'\n'*}"
version_name="$(sed -n "s/.*versionName='\([^']*\)'.*/\1/p" <<<"$badging")"
version_code="$(sed -n "s/.*versionCode='\([^']*\)'.*/\1/p" <<<"$badging")"
size_bytes="$(stat -c '%s' "$APK")"
sha256="$(sha256sum "$APK" | cut -d' ' -f1)"
log "OK: $APK ($((size_bytes / 1024)) KB, version $version_name ($version_code), sha256 $sha256)"

if [[ "$publish" == "true" ]]; then
  out="$APP/public/download"
  mkdir -p "$out"
  cp "$APK" "$out/walk-the-plot.apk"
  cat >"$out/walk-the-plot.json" <<EOF
{"versionName":"$version_name","versionCode":$version_code,"sizeBytes":$size_bytes,"sha256":"$sha256","builtAt":"$(date -u +%Y-%m-%dT%H:%M:%SZ)"}
EOF
  log "published to app/public/download/ (gitignored). Rebuild/deploy the web image, or copy to the VPS (ops/README.md)."
fi

echo "$APK"
