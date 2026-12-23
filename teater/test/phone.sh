#!/bin/bash
# test/phone.sh <app.apk> <pictures>: puts the app on the phone that is
# connected (in CI: a simulated one), starts it, throws something, goes back
# and looks for anything that broke.
set -uo pipefail
APK=$1; OUT=$2; APP=no.kkas18.spenn.teater; mkdir -p "$OUT"; bad=0
say() { echo "$1  $2"; [ "$1" = ok ] || bad=1; }
snap() { adb exec-out screencap -p > "$OUT/$1.png"; }
front() { adb shell dumpsys activity activities | grep -E "ResumedActivity" | grep -c "$APP"; }
adb wait-for-device; adb logcat -c; adb install -r -g "$APK" && say ok installed || say FAIL "not installed"
adb shell wm size; adb shell getprop ro.build.version.release; adb shell dumpsys package com.google.android.webview | grep -m1 versionName
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am start -W -n "$APP/.MainActivity" | grep -E "TotalTime|Status"
for i in $(seq 1 90); do adb logcat -d -s Spenn | grep -q " ready" && break; sleep 2; done
adb logcat -d -s Spenn | grep -q " ready" && say ok "the page is ready after about $((i * 2)) s" || say FAIL "the page never got ready"
sleep 6; snap 1_menu
read -r W H < <(adb shell wm size | tail -1 | sed 's/.*: //; s/x/ /')
adb shell input swipe $((W / 2)) $((H * 62 / 100)) $((W / 2)) $((H * 80 / 100)) 700; sleep 12; snap 2_act
for i in 1 2 3; do adb shell input swipe $((W / 2)) $((H * 60 / 100)) $((W * (40 + i * 5) / 100)) $((H * 84 / 100)) 500; sleep 2; done; snap 3_play
[ "$(front)" -ge 1 ] && say ok "still in front" || say FAIL "not in front any more"
adb shell input keyevent 4; sleep 4; snap 4_pause; [ "$(front)" -ge 1 ] && say ok "back pauses, and does not close" || say FAIL "back closed the app in the middle of an act"
adb shell input keyevent 3; sleep 3; adb shell am start -n "$APP/.MainActivity" > /dev/null; sleep 5; snap 5_again; [ "$(front)" -ge 1 ] && say ok "comes back after the home button" || say FAIL "did not come back"
adb logcat -d -s Spenn > "$OUT/log.txt"; adb logcat -d | grep -E "FATAL|AndroidRuntime|chromium.*(ERROR|crash)|lowmemorykiller.*$APP" | grep -v "D AndroidRuntime" | tail -30 > "$OUT/errors.txt"
grep -E "not in the app|SyntaxError|TypeError|ReferenceError|Uncaught" "$OUT/log.txt" && say FAIL "the page reported something" || say ok "the page reported nothing wrong"
grep -E "FATAL EXCEPTION" "$OUT/errors.txt" && say FAIL "it crashed" || say ok "no crash"
echo "--- log"; tail -25 "$OUT/log.txt"; echo "--- errors"; tail -12 "$OUT/errors.txt"; ls -la "$OUT"; exit $bad
