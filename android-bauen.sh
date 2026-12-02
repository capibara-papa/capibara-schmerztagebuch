#!/usr/bin/env bash
# android-bauen.sh – baut die eigenständige Android-App (APK) des Schmerztagebuchs (22.11.2026)
#
# Ergebnis:
#   • public/schmerztagebuch.apk  → landet beim nächsten „npx vite build“ in dist/ und ist dann auf dem
#     Heimserver unter /schmerztagebuch.apk herunterladbar (Mein Bereich → Handy einrichten).
#   • dist/ ist danach die normale Browser-Version (mit der APK darin) – fertig zum Aufspielen auf deinen Heimserver.
#
# Voraussetzungen (einmalig, alles außerhalb des Projekts unter ~/.schmerztagebuch-android/):
#   jdk21/…              Java 21 (Temurin, kostenlos) – Gradle läuft nicht mit neueren Java-Versionen
#   truststore21.jks     Zertifikatsliste für Java inkl. Virenschutz-Zertifikat (sonst scheitern Downloads)
#   release.jks          Signier-Schlüssel der App – NICHT verlieren, sonst lassen sich Updates nicht installieren
#   schluessel.properties  Passwörter zum Signier-Schlüssel (nie ins Projekt kopieren)
# Die App ist eigenständig (seit 22.11.2026): keine Server-Adresse, alle Daten nur im Handy (src/lib/allein/).
set -euo pipefail
cd "$(dirname "$0")"
H="$HOME/.schmerztagebuch-android"
export JAVA_HOME="$(ls -d "$H"/jdk21/jdk-21* | head -1)"
export ANDROID_HOME="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"
export JAVA_TOOL_OPTIONS="-Djavax.net.ssl.trustStore=$(cygpath -m "$H/truststore21.jks" 2>/dev/null || echo "$H/truststore21.jks") -Djavax.net.ssl.trustStorePassword=changeit"

# 1. Oberfläche für die App bauen – OHNE die alte APK darin (sonst steckt die App in sich selbst)
rm -f public/schmerztagebuch.apk
npx vite build
npx cap sync android

# 2. APK bauen und signieren
(cd android && ./gradlew.bat assembleRelease --no-daemon -q)
mkdir -p public
cp android/app/build/outputs/apk/release/app-release.apk public/schmerztagebuch.apk

# 3. Browser-Version neu bauen (enthält jetzt die APK zum Herunterladen)
npx vite build
ls -l public/schmerztagebuch.apk dist/schmerztagebuch.apk
echo "Fertig. Ordner dist/ auf den Heimserver kopieren."
