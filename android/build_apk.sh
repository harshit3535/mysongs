#!/bin/bash
# Builds Sur.apk without Gradle (needs: JDK 8+, aapt, dalvik-exchange, zipalign, apksigner, android-sdk-platform-23)
set -e; cd "$(dirname "$0")"
AJ=/usr/lib/android-sdk/platforms/android-23/android.jar; B=build; rm -rf $B; mkdir -p $B/classes
rm -rf assets/web; mkdir -p assets; cp -r ../docs assets/web
aapt package -f -M AndroidManifest.xml -S res -A assets -I $AJ -F $B/res.apk
javac --release 8 -nowarn -cp $AJ -d $B/classes src/com/harshit/sur/MainActivity.java
dalvik-exchange --dex --output=$B/classes.dex $B/classes
cp $B/res.apk $B/unsigned.apk; (cd $B && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 $B/unsigned.apk $B/aligned.apk
[ -f debug.keystore ] || keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias sur -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Sur"
apksigner sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android --out Sur.apk $B/aligned.apk
apksigner verify -v Sur.apk | head -4; ls -la Sur.apk
