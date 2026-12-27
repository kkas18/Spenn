#!/bin/bash
# test/phone.sh <app.apk> <pictures>: puts the app on the phone that is
# connected (in CI: a simulated one), starts it, throws something, goes back
# and looks for anything that broke.
#
# Every question to the phone has a time limit. A simulated phone that stops
# answering is told apart from an app that fails: it ends with 3, leaves a file
# called gone, and says what the machine knows about it. A file called began says
# that there was a phone at all. The same goes for a phone whose own browser
# engine never starts: then not a line of the app's code has been read.
set -uo pipefail
APK=$1; OUT=$2; APP=no.kkas18.spenn.teater; mkdir -p "$OUT"; bad=0; LIVE=
say() { echo "$1  $2"; [ "$1" = ok ] || bad=1; }
a() { timeout "${T:-${LIMIT:-30}}" adb "$@"; }                       # one question to the phone
there() { [ "$(T=10 a get-state 2>/dev/null)" = device ] && T=20 a shell true; }
machine() { free -m | sed -n '1,2p'; ps -eo pid,rss,pcpu,etimes,comm --sort=-rss | head -5; }
why() {  # what the phone itself said about the app and its browser engine
  echo "--- the phone about the app"; grep -iE "$APP|webview|chromium|cr_|ANR in|Watchdog" "$OUT/logcat.txt" 2>/dev/null | cut -c1-220 | tail -40
  echo "--- running"; T=20 a shell ps -A -o PID,ETIME,RSS,NAME 2>/dev/null | grep -iE "$APP|webview"
}
covered() {  # what lies in front, who has stopped answering, and what our own window was waiting for
  echo "--- in front"; T=20 a shell dumpsys window 2>/dev/null | grep -E "mCurrentFocus|mFocusedApp" | sort -u | cut -c1-160
  echo "--- the last that stopped answering"; T=20 a shell dumpsys activity lastanr 2>/dev/null | head -14 | cut -c1-200
  echo "--- what it was doing"; T=20 a shell dumpsys dropbox --print data_app_anr 2>/dev/null | sed -n '/^"main"/,/^$/p; /^"RenderThread"/,/^$/p' | head -60 | cut -c1-180
}
focus() { T=20 a shell dumpsys window 2>/dev/null | tr -d '\r' | sed -n 's/^ *mCurrentFocus=//p' | sort -u | paste -sd' ' - | cut -c1-120; }  # who gets what is typed
lost() {  # a key that did nothing: who had the keys, what has started lately, and what the phone said about it
  echo "--- the keys go to $(focus)"; T=20 a shell dumpsys input 2>/dev/null | grep -A3 -E "FocusedApplications|FocusedWindows|FocusRequests" | head -14 | cut -c1-160
  echo "--- started lately"; grep -E "Start proc|Displayed |ANR in|has died" "$OUT/logcat.txt" | tail -14 | cut -c1-170
  echo "--- about keys and windows"; grep -E "InputDispatcher|InputManager|ViewRootImpl|VRI\[|CoreBackPreview|BackNavigation|/Spenn " "$OUT/logcat.txt" | tail -24 | cut -c1-190
}
busy() {  # how much of its power the phone uses just now, in percent
  T=20 a shell 'head -1 /proc/stat; sleep 3; head -1 /proc/stat' | awk '{ t = 0; for (i = 2; i <= 8; i++) t += $i; if (NR == 1) { a = t; b = $5 } else if (t > a) print int(100 - 100 * ($5 - b) / (t - a)) }'
}
calm() {  # one that has just been switched on has a lot to do of its own: nobody starts a game in the middle of that
  local i b n=0; for i in $(seq 1 25); do b=$(busy); [ "${b:-100}" -lt 30 ] && n=$((n + 1)) || n=0; [ $n = 2 ] && break; done
  echo "    the phone had calmed down after $((i * 3)) s (it uses ${b:-?} % of its power)"
}
halts() {  # the phone itself writes down when a window has stood still: the longest ones of ours, in sixtieths of a second
  local who; who=$(page | sed -nE 's/.*Spenn *\( *([0-9]+)\).*/\1/p' | sort -u | paste -sd'|' -)
  grep -E "Choreographer\( *($who)\)" "$OUT/logcat.txt" | grep -oE "Skipped [0-9]+" | cut -c9- | sort -nr | head -5 | paste -sd' ' -
}
mute() { ! grep -qE "/(Spenn|chromium) *\(" "$OUT/logcat.txt"; }  # neither the page nor the engine under it has said a word
gone() {
  echo "FAIL  the simulated phone stopped answering $1" | tee "$OUT/gone"; machine; why
  sudo -n dmesg 2>/dev/null | grep -iE "killed process|out of memory|segfault|qemu" | tail -5
  T=10 a devices; tail -15 "$OUT/logcat.txt" 2>/dev/null; [ -n "$LIVE" ] && kill "$LIVE" 2>/dev/null; exit 3
}
snap() { a exec-out screencap -p > "$OUT/$1.png" || there || gone "at picture $1"; }
front() { a shell dumpsys activity activities | grep -E "ResumedActivity" | grep -c "$APP"; }
page() { grep "/Spenn " "$OUT/logcat.txt"; }
opened() { page | grep -c " opens the page"; }
ready() { page | awk '/ opens the page/ { n++; r = 0 } / ready/ { r = n } END { exit !r }'; }  # the page that was opened last has got ready
# (Those who are tired of waiting put a finger on the glass, and the phone wants an answer to that within five seconds.)
await() { for i in $(seq 1 100); do ready && break; [ $i = 5 ] && a shell input tap 300 900; [ $((i % 10)) = 0 ] && { there || gone "while the page was loading"; }; sleep 2; done; ready; }
changes() { page | grep -cE "though the phone has changed: 0x[89a-f][0-9a-f]{7}"; }  # how often its looks were changed under us
# About the microphone. The question is put by the phone, and it is the phone that says where the button for "yes" is.
noted() { page | grep -c "$1"; }
until_() { for i in $(seq 1 "$2"); do [ "$(noted "$1")" -gt "${3:-0}" ] && return 0; sleep 2; done; return 1; }
finger() { a shell input tap $((W * $1 / 1000)) $((H * $2 / 1000)); }  # in thousandths of the screen
press() {  # a finger here, until this page is up. (One that is lifted too late by a phone that has much to do was no tap. People then try again.)
  local k n; for k in 1 2 3; do n=$(noted "$3"); finger "$1" "$2"; until_ "$3" 6 "$n" && { [ $k = 1 ] || echo "    it took $k taps to get to: $3"; sleep 4; return 0; }; done
  echo "    no tap led to: $3"; return 1
}
allow() {  # yes, while the app is in use: found by its name, for it is in another place on every phone; until the app has its answer
  local b n k; n=$(noted "the microphone: "); for k in $(seq 1 8); do
    T=30 a shell uiautomator dump /data/local/tmp/window.xml > /dev/null 2>&1
    b=$(T=20 a shell cat /data/local/tmp/window.xml 2>/dev/null | tr '>' '\n' | sed -nE '/permission_allow_foreground_only_button/s/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p' | head -1)
    [ -n "$b" ] && { set -- $b; a shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); until_ "the microphone: " 4 "$n" && return 0; }
    sleep 2
  done; return 1
}
playing() { page | grep -E "stays lit|may go dark" | tail -1 | grep -q "stays lit"; }  # the screen stays lit during an act, and only then

date > "$OUT/began"
T=120 a wait-for-device || gone "before we began"
a logcat -c; adb logcat -v time > "$OUT/logcat.txt" 2>/dev/null & LIVE=$!
T=180 a install -r -g "$APK" && say ok installed || { there || gone "while installing"; say FAIL "not installed"; }
# (Everything the app asks for has been said yes to now. The microphone it has to ask for itself.)
a shell pm revoke "$APP" android.permission.RECORD_AUDIO
a shell wm size; a shell getprop ro.build.version.release; a shell dumpsys package com.google.android.webview | grep -m1 versionName
a shell settings put secure immersive_mode_confirmations confirmed
# Another app that is slow, such as the home screen, is not to lay its own box over the game. (Ours is then ended by the phone if it stops
# answering, and that is found below.)
a shell settings put global hide_error_dialogs 1
calm
T=90 a shell am start -W -n "$APP/.MainActivity" | grep -E "TotalTime|Status"
if await; then
  # Without a graphics card it takes its time, and the line "start:" in the log below says for what. More than a minute is not a slow machine,
  # it is something that is in the way (once: two eyes that moved all the time; and once a picture in full size for every lamp that was lit).
  [ $((i * 2)) -le 60 ] && say ok "the page is ready after about $((i * 2)) s" || say FAIL "the page took $((i * 2)) s to get ready"
else
  mute && gone "when its browser engine was to start (200 s without a line from it)"
  say FAIL "the page never got ready"; why
fi
# (The phone finds its network, its language and its colours while the page is loading: that is no reason to fetch it once more.)
[ "$(opened)" -le 1 ] || { say FAIL "the page was opened $(opened) times by itself"; page | grep -E "made anew|closed by the phone"; }
read -r W H < <(a shell wm size | tail -1 | sed 's/.*: //; s/x/ /'); [ -n "${H:-}" ] || gone "when asked for its size"
# The first time there is a joke before the lights go up. A touch is enough to get on with it, and does not start anything.
machine; sleep 6; snap 0_joke; a shell input tap $((W / 2)) $((H * 45 / 100))
sleep 26; snap 1_menu  # the title is let down first, and there is about one picture a second
playing && say FAIL "it started by itself"
# In the menu there is nothing to go back from: there "back" is the phone's own. A game that was started from the home screen it keeps, this
# one was not: then the page has to be fetched once more, and the title let down.
was=$(opened)
echo "    the keys go to $(focus)"; a shell input keyevent 4; for i in $(seq 1 8); do sleep 2; [ "$(front)" = 0 ] && break; done
[ "$(front)" = 0 ] && say ok "back in the menu leaves the game" || { say FAIL "back in the menu did not leave the game"; lost; }
a shell am start -n "$APP/.MainActivity" > /dev/null; sleep 6; [ "$(front)" -ge 1 ] && say ok "and one can return to it" || say FAIL "it did not return"
if [ "$(opened)" -gt "$was" ]; then await && say ok "the page was opened again, and is ready" || say FAIL "the page did not get ready again"; sleep 26; fi
# Somebody lends the monsters a voice: achievements, the cast, "lend them all your voice", a laugh. First the game says what it is for, then the
# phone asks. The microphone is on for as long as it listens (nobody laughs here: a few seconds), and then off.
press 818 854 "page: goals" && press 485 83 "page: goals troupe" && press 500 406 "page: desk" && press 153 625 "page: door"; snap 1_voice
if press 500 841 "asks for the microphone"; then
  allow && say ok "the phone asks whether the game may use the microphone" || { say FAIL "the phone's question was not found"; covered; }
  if until_ "the microphone is on" 15; then
    say ok "yes: it listens"; snap 1_listens
    until_ "the microphone is off" 20 && say ok "and then it does not any more" || say FAIL "the microphone stays on"
  else say FAIL "yes was said, and it does not listen"; page | tail -6; T=20 a shell dumpsys package "$APP" 2>/dev/null | grep -m2 RECORD_AUDIO; fi
  for k in 1 2; do was=$(noted "went back"); a shell input keyevent 4; until_ "went back" 8 "$was" || { say FAIL "back did not leave the page (time $k)"; lost; }; sleep 3; done
  [ "$(noted "the microphone is on")" = "$(noted "the microphone is off")" ] && [ "$(front)" -ge 1 ] && say ok "back in the menu, and nobody listens" || say FAIL "the microphone is on in the menu, or the game is gone"
else say FAIL "nobody got as far as the microphone"; page | tail -8; covered; fi
# (Whatever happened there: what comes now is about the game, and begins in the menu.)
for k in 1 2 3; do case "$(page | grep " page: " | tail -1)" in "" | *"page: none"*) break;; esac; a shell input keyevent 4; sleep 5; done
a shell input swipe $((W / 2)) $((H * 62 / 100)) $((W / 2)) $((H * 80 / 100)) 700
for i in $(seq 1 20); do playing && break; sleep 2; done
playing && say ok "a pull and a let go starts the game" || { say FAIL "a pull and a let go did not start the game"; covered; why; }
# A simulated phone draws few pictures a second, and the game waits for each of them.
sleep 24; snap 2_act
for i in 1 2 3; do a shell input swipe $((W / 2)) $((H * 60 / 100)) $((W * (40 + i * 5) / 100)) $((H * 84 / 100)) 500; sleep 4; done; snap 3_play
there || gone "while playing"
[ "$(front)" -ge 1 ] && say ok "still in front" || say FAIL "not in front any more"
# People change their wallpaper, and the phone takes its colours from it: every app is told, and those that do not say that they can take it
# are closed and opened anew. The same happens when the phone's own letters are changed, and that can be done from here.
looks=$(a shell cmd overlay list android | tr -d '\r' | sed -n 's/^\[ \] //p' | grep -E "theme\.font|display\.cutout" | sort -r | head -1); was=$(opened); heard=1
for how in enable disable; do
  n=$(changes); a shell cmd overlay $how "$looks"; for i in $(seq 1 15); do [ "$(changes)" -gt "$n" ] && break; sleep 2; done
  [ "$(changes)" -gt "$n" ] || { heard=; say FAIL "the app never heard that the phone changed its looks ($how $looks)"; a shell cmd overlay list android; page | tail -4; }
done
if [ "$(opened)" != "$was" ] || ! playing; then say FAIL "the act was lost when the phone changed its looks ($looks)"
elif [ -n "$heard" ]; then say ok "goes on when the phone changes its looks ($looks)"; fi
echo "    the keys go to $(focus)"; a shell input keyevent 4; for i in $(seq 1 8); do sleep 2; playing || break; done
playing && { say FAIL "back did not pause"; lost; } || say ok "back pauses"
sleep 3; snap 4_pause; [ "$(front)" -ge 1 ] && say ok "back does not close the app" || say FAIL "back closed the app in the middle of an act"
a shell input keyevent 3; sleep 3; a shell am start -n "$APP/.MainActivity" > /dev/null; sleep 5; snap 5_again; [ "$(front)" -ge 1 ] && say ok "comes back after the home button" || say FAIL "did not come back"
there || gone "at the end"
a shell dumpsys meminfo "$APP" | grep -m1 "TOTAL PSS"
page > "$OUT/log.txt"; grep -E "FATAL|AndroidRuntime|chromium.*(ERROR|crash)|lowmemorykiller.*$APP" "$OUT/logcat.txt" | grep -v "D/AndroidRuntime" | tail -30 > "$OUT/errors.txt"
grep -E "not in the app|SyntaxError|TypeError|ReferenceError|Uncaught|closed by the phone" "$OUT/log.txt" && say FAIL "the page reported something" || say ok "the page reported nothing wrong"
grep -E "FATAL EXCEPTION" "$OUT/errors.txt" && say FAIL "it crashed" || say ok "no crash"
grep "ANR in $APP" "$OUT/logcat.txt" && { say FAIL "it stopped answering the phone"; covered; }
echo "--- its longest halts (sixtieths of a second): $(halts)"
kill "$LIVE" 2>/dev/null
echo "--- log"; tail -40 "$OUT/log.txt"; echo "--- errors"; tail -12 "$OUT/errors.txt"; ls -la "$OUT"; exit $bad
