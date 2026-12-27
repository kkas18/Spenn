package no.kkas18.spenn.teater;

import android.Manifest;
import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Rect;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * One screen that holds the game. The game itself is a web page inside the app
 * (assets/www); everything it asks for is answered from there and nothing is
 * fetched from the net, which the app has no permission to use anyway.
 */
public class MainActivity extends Activity {
    private static final String TAG = "Spenn";
    /** Set aside by Google for pages that live inside an app. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("glb", "model/gltf-binary");
        TYPES.put("webp", "image/webp");
        TYPES.put("png", "image/png");
        TYPES.put("mp3", "audio/mpeg");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("txt", "text/plain");
    }

    private WebView web;
    private long backAt;
    /** Somebody else is playing music. Asked before the game itself makes a sound: afterwards nobody can tell. */
    private volatile boolean music;
    /** Why the phone closed the page the last time, until the page has been told. */
    private volatile String gone = "";
    /** On while somebody records a sound for one of the monsters, and never otherwise. */
    private final Mic mic = new Mic();
    /** The question of whether we may; and somebody has just said no to it. */
    private static final int ASKS = 1;
    private volatile boolean refused;
    /** Wants to hear of "back" (from Android 13 the phone has to be told so beforehand). */
    private Object back;
    /** How the phone was set the last time we heard of it. */
    private Configuration was;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        // Sixty pictures a second is what the game draws; more would only heat the phone.
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredRefreshRate = 60f;
        getWindow().setAttributes(p);
        listen();
        was = new Configuration(getResources().getConfiguration());
        open();
    }

    /** The phone was turned, got a new wallpaper, another language … Nothing here depends on it: the page sees for itself how large it is. */
    @Override
    public void onConfigurationChanged(Configuration now) {
        super.onConfigurationChanged(now);
        Log.i(TAG, "goes on, though the phone has changed: 0x" + Integer.toHexString(was.diff(now))); // test/phone.sh changes it in an act, and reads this
        was = new Configuration(now);
    }

    private void listen() {
        AudioManager a = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        music = a != null && a.isMusicActive();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        Log.i(TAG, "opens the page"); // test/phone.sh reads this, and waits for "ready"
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(18, 6, 15));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);                                   // the game has a setting of its own for larger print
        web.addJavascriptInterface(new Host(this), "SpennHost");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? Log.ERROR : Log.INFO, TAG, m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        // A long pull must not turn into the phone's own "back" from the edge.
        if (Build.VERSION.SDK_INT >= 29) {
            web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> v.setSystemGestureExclusionRects(List.of(new Rect(0, 0, r - l, b - t))));
        }
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl("https://" + HOST + "/index.html");
        hideBars();
    }

    /** The whole screen for the stage; a swipe from the edge brings the bars back for a moment. */
    private void hideBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideBars();
    }

    @Override
    protected void onPause() {
        mic.stop();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        listen();
        web.onResume();
        hideBars();
    }

    /** Whoever owns the phone has said whether we may use the microphone, or has let the question be. The page is told when it is in front again. */
    @Override
    public void onRequestPermissionsResult(int code, String[] what, int[] said) {
        super.onRequestPermissionsResult(code, what, said);
        if (code != ASKS) return;
        refused = said.length > 0 && said[0] != PackageManager.PERMISSION_GRANTED;
        Log.i(TAG, "the microphone: " + (said.length == 0 ? "not answered" : refused ? "no" : "yes"));
        web.post(() -> web.evaluateJavascript("window.spennMic && window.spennMic()", null));
    }

    /** While there is something on the screen to go back from, "back" is ours. When there is not, the phone does what it always does
     *  with it, and can show where it leads while the finger is still on its way. */
    @TargetApi(33)
    private void holdBack(boolean on) {
        if (Build.VERSION.SDK_INT < 33 || on == (back != null)) return;
        Log.i(TAG, on ? "back is the game's" : "back is the phone's");
        OnBackInvokedDispatcher d = getOnBackInvokedDispatcher();
        if (on) {
            OnBackInvokedCallback c = this::goBack;
            d.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, c);
            back = c;
        } else {
            d.unregisterOnBackInvokedCallback((OnBackInvokedCallback) back);
            back = null;
        }
    }

    @Override
    protected void onDestroy() {
        // It should not happen (AndroidManifest.xml: configChanges): the page has to be opened anew, and the act begins again. test/phone.sh reads this.
        if (isChangingConfigurations()) Log.w(TAG, "the window is made anew, 0x" + Integer.toHexString(getChangingConfigurations()));
        mic.stop();
        if (web != null) web.destroy();
        super.onDestroy();
    }

    /** Up to Android 12. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    /** The game says whether there was anything to go back from; if not, the app steps aside. */
    private void goBack() {
        long now = System.currentTimeMillis();
        if (now - backAt < 120) return;
        backAt = now;
        Log.i(TAG, "back was pressed"); // and below what came of it: test/phone.sh presses it twice
        web.evaluateJavascript("window.spennBack ? window.spennBack() : false", v -> {
            boolean any = "true".equals(v);
            Log.i(TAG, (any ? "went back" : "nothing to go back from, steps aside") + " (after " + (System.currentTimeMillis() - now) + " ms)");
            if (!any) moveTaskToBack(true);
        });
    }

    /** Answers every request from the files inside the app. */
    private class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest q) {
            String path = q.getUrl().getPath();
            if (!HOST.equals(q.getUrl().getHost()) || path == null || path.contains("..")) return nothing();
            if (path.equals("/")) path = "/index.html";
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                WebResourceResponse r = new WebResourceResponse(type == null ? "application/octet-stream" : type, type != null && type.startsWith("text/") ? "utf-8" : null, getAssets().open("www" + path));
                r.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-store"));
                return r;
            } catch (IOException e) {
                Log.w(TAG, "not in the app: " + path);
                return nothing();
            }
        }

        private WebResourceResponse nothing() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest q) {
            return !HOST.equals(q.getUrl().getHost());        // nowhere to go but here
        }

        /** The phone took the page's memory back: put up a new one. The act is saved. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail d) {
            Log.w(TAG, "the page was closed by the phone, opening it again");
            gone = d.didCrash() ? "it crashed" : "to free memory";
            mic.stop();
            holdBack(false);
            ((ViewGroup) view.getParent()).removeView(view);
            view.destroy();
            open();
            return true;
        }
    }

    /** What the page may ask of the phone. */
    private static class Host {
        private final MainActivity c;
        private final Vibrator v;
        private final Voices voices;

        Host(MainActivity c) {
            this.c = c;
            this.v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
            this.voices = new Voices(c);
        }

        @JavascriptInterface
        public void buzz(int ms) {
            if (v == null || !v.hasVibrator()) return;
            int t = Math.max(8, Math.min(ms, 400));
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(t, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(t);
        }

        /** The screen stays lit during an act, but not in a pause that has been forgotten. */
        @JavascriptInterface
        public void awake(boolean on) {
            Log.i(TAG, on ? "stays lit" : "may go dark"); // test/phone.sh reads this: an act is on, or it is not
            c.runOnUiThread(() -> {
                if (on) c.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else c.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** How large the owner of the phone likes the print (1 is normal). */
        @JavascriptInterface
        public float scale() {
            return c.getResources().getConfiguration().fontScale;
        }

        /** The owner of the phone is listening to something: then the game leaves out its own tune. */
        @JavascriptInterface
        public boolean music() {
            return c.music;
        }

        @JavascriptInterface
        public void back(boolean any) {
            c.runOnUiThread(() -> c.holdBack(any));
        }

        @JavascriptInterface
        public String gone() {
            String g = c.gone;
            c.gone = "";
            return g;
        }

        @JavascriptInterface
        public void copy(String text) {
            c.runOnUiThread(() -> {
                ClipboardManager m = (ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
                if (m != null) m.setPrimaryClip(ClipData.newPlainText("Spenn", text));
            });
        }

        /** May the microphone be used? "none": there is none. "yes". "no": the phone does not put the question any more.
         *  "ask": it can be asked. */
        @JavascriptInterface
        public String mic() {
            if (!c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE)) return "none";
            if (c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) return "yes";
            return c.refused && !c.shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO) ? "no" : "ask";
        }

        /** The phone puts the question; window.spennMic() is called when there is an answer. */
        @JavascriptInterface
        public void micAsk() {
            Log.i(TAG, "asks for the microphone"); // test/phone.sh waits for this, answers, and waits for Mic.java
            c.runOnUiThread(() -> c.requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, ASKS));
        }

        @JavascriptInterface
        public boolean micOn() {
            return "yes".equals(mic()) && c.mic.start();
        }

        @JavascriptInterface
        public float micLevel() {
            return c.mic.level();
        }

        @JavascriptInterface
        public String micOff() {
            return c.mic.take();
        }

        /** Where one can change one's mind. */
        @JavascriptInterface
        public void micSettings() {
            c.runOnUiThread(() -> {
                try {
                    c.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", c.getPackageName(), null)));
                } catch (RuntimeException e) {
                    Log.w(TAG, "no settings: " + e);
                }
            });
        }

        @JavascriptInterface
        public String voices() {
            return voices.names();
        }

        @JavascriptInterface
        public String voice(String name) {
            return voices.read(name);
        }

        @JavascriptInterface
        public boolean keep(String name, String sound) {
            return voices.write(name, sound);
        }

        @JavascriptInterface
        public void forget(String name) {
            voices.drop(name);
        }

        @JavascriptInterface
        public void ready() {
            Log.i(TAG, "ready");
        }
    }
}
