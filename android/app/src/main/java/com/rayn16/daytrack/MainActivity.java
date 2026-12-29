package com.rayn16.daytrack;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Insets;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.PersistableBundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Scanner;
import java.util.concurrent.atomic.AtomicReference;

// DayTrack's window: the web app from the APK in a WebView. What a page can't do by itself goes through Bridge, which the page
// knows as window.DayTrackNative; answers come back through window.dt (both in web/app.js).
public class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/", START = HOME + "assets/web/index.html";
    private static final String RELEASES = "https://github.com/Rayn16/DayTrack/releases/", APK = RELEASES + "download/app/DayTrack.apk";
    private static final List<String> PAGES = Arrays.asList("", "gwen", "boss", "walk", "add", "wake"); // the only ones an intent can ask for, "" is Today
    private static final int MIC = 1, NOTIF = 2, CITY = 3, FILE = 4, WAKE = 5, LOCATION = 6, STEPS = 7; // what a permission or a file was asked for

    private FrameLayout root;
    private WebView web;
    private boolean ready; // the page is running
    private final List<String> waiting = new ArrayList<>(); // for the page, from before that
    private final AtomicReference<String> share = new AtomicReference<>("");
    private SpeechRecognizer speech;
    private String language = "";
    private TextToSpeech voice;
    private ValueCallback<Uri[]> file;
    private Runnable city; // answers the page's question where the phone is
    private static volatile long update = -1; // its number in Android's list of downloads
    private int wakeStep = -1; // which of the settings for "Hey Gwen" comes next, -1 when it's not being set up

    static Intent intent(Context c, String page) { return new Intent(c, MainActivity.class).setData(Uri.fromParts("daytrack", page, null)); }

    static PendingIntent open(Context c, String page) { return PendingIntent.getActivity(c, 0, intent(c, page).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), Phone.UPDATE); }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        PollReceiver.schedule(this);
        WebViewAssetLoader files = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT); // no white flash at night
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // Gwen's voice
        web.addJavascriptInterface(new Bridge(), "DayTrackNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return files.shouldInterceptRequest(r.getUrl()); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String url = r.getUrl().toString();
                if (url.startsWith(HOME)) return false;
                if (url.startsWith("https://") || url.startsWith("http://")) start(new Intent(Intent.ACTION_VIEW, r.getUrl())); // links open in their own apps
                return true;
            }

            // Android took the page's memory back. Load it again, or the whole app would stop and a walk with it.
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> answer, FileChooserParams p) {
                if (file != null) file.onReceiveValue(null);
                file = answer;
                // Any type: the Files app doesn't know every .json as one
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), FILE); return true; }
                catch (RuntimeException e) { file = null; return false; }
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback answer) {
                city = () -> answer.invoke(origin, granted(Manifest.permission.ACCESS_COARSE_LOCATION), false);
                if (granted(Manifest.permission.ACCESS_COARSE_LOCATION)) city.run();
                else requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, CITY);
            }
        });
        // The page's colour runs on behind the status bar and the buttons; the page itself stays clear of them and of the keyboard
        root = new FrameLayout(this);
        root.addView(web);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), keys = in.getInsets(WindowInsets.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keys.bottom));
            return WindowInsets.CONSUMED;
        });
        getWindow().setDecorFitsSystemWindows(false);
        setContentView(root);
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                () -> web.evaluateJavascript("window.dt&&dt.back()", moved -> { if (!"true".equals(moved)) moveTaskToBack(true); }));

        // Not again when Android rebuilds the window, or when it's opened from the recent apps
        boolean fresh = saved == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0;
        String page = fresh ? page(getIntent()) : null;
        web.loadUrl(START + (page == null || page.isEmpty() ? "" : page.equals("add") ? "?add=1" : page.equals("wake") ? "?talk=1#/gwen" : "#/" + page));
        if (fresh) handle(getIntent());
        registerReceiver(downloaded, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), RECEIVER_EXPORTED); // the downloader is another app
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String page = page(i);
        if (page != null) js(page.equals("add") || page.equals("wake") ? page + "()" : "open('#/" + page + "')");
        handle(i);
    }

    private String page(Intent i) {
        String page = "daytrack".equals(i.getScheme()) ? i.getData().getSchemeSpecificPart() : null;
        if (!PAGES.contains(page)) return null; // stay where it was
        if (page.equals("boss")) BossAlarm.stop(this);
        // "Hey Gwen" shows over the lock screen, but only when the phone just heard her: no other app can get past the lock with it
        if (page.equals("wake")) { if (WakeService.justWoke()) overLock(true); else return "gwen"; }
        return page;
    }

    // Text shared from another app
    private void handle(Intent i) {
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT), subject = i.getCharSequenceExtra(Intent.EXTRA_SUBJECT);
            try { share.set(new JSONObject().put("text", text == null ? "" : text.toString()).put("subject", subject == null ? "" : subject.toString()).toString()); } catch (JSONException ignored) { }
            if (ready) js("shared()"); // a page that's starting asks for it itself
        }
    }

    // While DayTrack is on screen the microphone is the page's; when it's gone "Hey Gwen" listens again.
    // Android only lets the listener start from an open app, so this also brings it back after a restart.
    @Override
    protected void onStart() { super.onStart(); WakeService.appOpen = true; WakeService.start(this); }

    @Override
    protected void onRestart() { super.onRestart(); if (wakeStep >= 0) setUpWake(); }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.cancel("gwen", 1);
        nm.cancel(WakeService.UP_ID);
        if (ready) js("resume()");
    }

    @Override
    protected void onPause() { web.onPause(); super.onPause(); }

    @Override
    protected void onStop() { WakeService.appOpen = false; overLock(false); super.onStop(); }

    @Override
    protected void onDestroy() {
        unregisterReceiver(downloaded);
        if (speech != null) speech.destroy();
        if (voice != null) voice.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int what, int how, Intent data) {
        if (what != FILE || file == null) return;
        file.onReceiveValue(how == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
        file = null;
    }

    @Override
    public void onRequestPermissionsResult(int what, String[] names, int[] answers) {
        boolean ok = answers.length > 0 && answers[0] == PackageManager.PERMISSION_GRANTED;
        if (what == CITY && city != null) city.run();
        else if (what == MIC) { if (ok) listen(); else heard("error", "not-allowed"); }
        else if (what == WAKE) heyGwen(ok);
        else js("perm(" + ok + ")");
    }

    private boolean granted(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private boolean start(Intent i) { try { startActivity(i); return true; } catch (RuntimeException e) { return false; } } // no app for it

    private boolean settings(String page) { return start(new Intent(page, Uri.parse("package:" + getPackageName()))); }

    // Calls window.dt, once the page is there
    private void js(String call) { runOnUiThread(() -> { if (ready) web.evaluateJavascript("dt." + call, null); else waiting.add(call); }); }

    private static String quote(String s) { return s == null ? "null" : JSONObject.quote(s); }

    private void overLock(boolean on) { setShowWhenLocked(on); setTurnScreenOn(on); }

    // ── "Hey Gwen" ──
    private void heyGwen(boolean on) {
        WakeService.set(this, on);
        js("hey(" + on + ")");
        if (on) { wakeStep = 0; setUpWake(); }
    }

    // To open her while the phone is locked or in use, Android wants two more switches. One Settings page at a time, only the missing ones.
    private void setUpWake() {
        while (wakeStep >= 0) switch (wakeStep++) {
            case 0: if (Build.VERSION.SDK_INT >= 34 && !getSystemService(NotificationManager.class).canUseFullScreenIntent() && settings(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)) return; break;
            case 1: if (!Settings.canDrawOverlays(this) && settings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)) return; break;
            default: wakeStep = -1;
        }
    }

    // ── Talking ──
    private void heard(String kind, String text) {
        js("speech(" + quote(kind) + "," + quote(text) + ")");
        if (!kind.equals("partial")) js("speech('end')");
    }

    private void listen() {
        if (speech == null) {
            speech = SpeechRecognizer.createSpeechRecognizer(this);
            speech.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle b) { }
                public void onBeginningOfSpeech() { }
                public void onRmsChanged(float v) { }
                public void onBufferReceived(byte[] b) { }
                public void onEndOfSpeech() { }
                public void onEvent(int t, Bundle b) { }
                public void onPartialResults(Bundle b) { if (!first(b).isEmpty()) heard("partial", first(b)); }
                public void onResults(Bundle b) { heard("final", first(b)); }
                public void onError(int e) { heard("error", e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : "nothing"); }
            });
        }
        speech.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_LANGUAGE, language));
    }

    private static String first(Bundle b) {
        List<String> all = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() ? "" : all.get(0);
    }

    private void say(String text, String lang) {
        voice.setLanguage(Locale.forLanguageTag(lang));
        if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "gwen") != TextToSpeech.SUCCESS) js("spoken()");
    }

    // ── Updates ──
    // Android's own downloader gets the newest APK: it shows how far it is, and goes on by itself after a lost connection
    private void download() {
        DownloadManager dm = getSystemService(DownloadManager.class);
        try {
            if (update != -1) dm.remove(update); // tapped again: from the start
            update = dm.enqueue(new DownloadManager.Request(Uri.parse(APK)).setTitle("DayTrack").setMimeType("application/vnd.android.package-archive")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED));
        } catch (RuntimeException e) { notDownloaded(); } // someone turned that downloader off
    }

    // Then Android asks to install it. If DayTrack isn't on the screen by then, a tap on the finished download does the same.
    // (Not with a PackageInstaller session: from Android 15 on, its answer isn't allowed to open the question.)
    private final BroadcastReceiver downloaded = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            if (update == -1 || i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != update) return;
            DownloadManager dm = getSystemService(DownloadManager.class);
            try (Cursor d = dm.query(new DownloadManager.Query().setFilterById(update))) {
                int how = d != null && d.moveToFirst() ? d.getInt(d.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) : 0; // 0: stopped by hand
                if (how == DownloadManager.STATUS_FAILED) notDownloaded();
                else if (how == DownloadManager.STATUS_SUCCESSFUL) start(new Intent(Intent.ACTION_VIEW).setDataAndType(dm.getUriForDownloadedFile(update), "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        }
    };

    private void notDownloaded() { js("notDownloaded()"); start(new Intent(Intent.ACTION_VIEW, Uri.parse(APK))); } // the browser may still get it

    // ── What the page can call. These run off the main thread. ──
    private class Bridge {
        private final Context c = MainActivity.this;

        @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; waiting.forEach(MainActivity.this::js); waiting.clear(); }); }

        // The status bar and the button bar take the page's colour
        @JavascriptInterface public void bars(int r, int g, int b) {
            int dark = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; // dark icons
            runOnUiThread(() -> {
                root.setBackgroundColor(Color.rgb(r, g, b));
                getWindow().getInsetsController().setSystemBarsAppearance(r + g + b > 382 ? dark : 0, dark);
            });
        }

        @JavascriptInterface public void keyboard() { runOnUiThread(() -> { web.requestFocus(); getWindow().getInsetsController().show(WindowInsets.Type.ime()); }); }

        // Where to look for Gwen's texts, with what key, and the time of the last one the page has
        @JavascriptInterface public void setServer(String url, String key, String after) {
            Phone.prefs(c).edit().putString("server", url).putString("key", key).putLong("after", Math.max(Phone.prefs(c).getLong("after", 0), Long.parseLong(after))).apply();
        }

        @JavascriptInterface public void words(String json) { Phone.prefs(c).edit().putString("words", json).apply(); }

        // Marked as private, so Android doesn't show it on the screen
        @JavascriptInterface public void copy(String secret) {
            ClipData clip = ClipData.newPlainText("DayTrack", secret);
            PersistableBundle hide = new PersistableBundle();
            hide.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
            clip.getDescription().setExtras(hide);
            getSystemService(ClipboardManager.class).setPrimaryClip(clip);
        }

        // Alerts
        @JavascriptInterface public boolean notifOn() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }

        // Android asks once. After a no, only its own Settings page can turn them on.
        @JavascriptInterface public void askNotif() {
            runOnUiThread(() -> {
                boolean asked = granted(Manifest.permission.POST_NOTIFICATIONS) || Phone.prefs(c).getBoolean("askedNotif", false);
                Phone.prefs(c).edit().putBoolean("askedNotif", true).apply();
                if (asked) start(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                else requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF);
            });
        }

        @JavascriptInterface public void show(String title, String body) { Phone.show(c, Phone.REMINDERS, "test", Phone.note(c, Phone.REMINDERS, title, body, "")); }

        @JavascriptInterface public void reminders(String json) { Reminders.set(c, json); }

        @JavascriptInterface public String takeActions() { return Reminders.takeActions(c); }

        @JavascriptInterface public void bosses(String json) { BossAlarm.set(c, json); }

        @JavascriptInterface public void stopBoss() { BossAlarm.stop(c); }

        // The widget
        @JavascriptInterface public void widget(String json) { Phone.prefs(c).edit().putString("widget", json).apply(); DayWidget.refresh(c); }

        @JavascriptInterface public String oldWidget() { return Phone.prefs(c).getString("widget", "{}"); } // DayTrack 1 kept the level in it

        // {text, subject} shared from another app, once
        @JavascriptInterface public String takeShare() { return share.getAndSet(""); }

        // Gwen
        @JavascriptInterface public void heyGwen(boolean on) {
            runOnUiThread(() -> {
                if (!on || granted(Manifest.permission.RECORD_AUDIO)) MainActivity.this.heyGwen(on);
                else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO, Manifest.permission.POST_NOTIFICATIONS}, WAKE);
            });
        }

        @JavascriptInterface public boolean heyGwenOn() { return WakeService.on(c); }

        @JavascriptInterface public void wakeDone() { runOnUiThread(() -> overLock(false)); } // back behind the lock

        @JavascriptInterface public boolean hasSpeech() { return SpeechRecognizer.isRecognitionAvailable(c); }

        @JavascriptInterface public void listen(boolean partial, String lang) {
            runOnUiThread(() -> {
                language = lang;
                if (granted(Manifest.permission.RECORD_AUDIO)) MainActivity.this.listen(); else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
            });
        }

        @JavascriptInterface public void cancelListening() { runOnUiThread(() -> { if (speech != null) speech.cancel(); }); }

        @JavascriptInterface public void speak(String text, String lang) {
            runOnUiThread(() -> {
                if (voice != null) { say(text, lang); return; }
                voice = new TextToSpeech(c, how -> { if (how == TextToSpeech.SUCCESS) say(text, lang); else { voice = null; js("spoken()"); } });
                voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { js("spoken()"); }
                    @Override public void onError(String id) { js("spoken()"); }
                });
            });
        }

        @JavascriptInterface public void hush() { runOnUiThread(() -> { if (voice != null) voice.stop(); }); }

        // Walks and steps
        @JavascriptInterface public boolean hasPerm(String what) { return granted(what.equals("steps") ? Manifest.permission.ACTIVITY_RECOGNITION : Manifest.permission.ACCESS_FINE_LOCATION); }

        @JavascriptInterface public void askPerm(String what) {
            runOnUiThread(() -> {
                if (what.equals("steps")) requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, STEPS);
                else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION);
            });
        }

        // The answer goes to dt.steps
        @JavascriptInterface public void readSteps() { new Thread(() -> js("steps(" + Steps.read(c) + ")")).start(); }

        // false: Android is asking for the location first
        @JavascriptInterface public boolean walkStart() {
            if (!hasPerm("location")) { askPerm("location"); return false; }
            WalkService.start(c);
            return true;
        }

        @JavascriptInterface public void walkStop() { WalkService.stop(c); }

        @JavascriptInterface public String walkPoints(int from) { return WalkService.since(from); }

        @JavascriptInterface public boolean walking() { return WalkService.running; }

        // The lock
        private static final int LOCKS = BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

        @JavascriptInterface public boolean canLock() { return getSystemService(BiometricManager.class).canAuthenticate(LOCKS) == BiometricManager.BIOMETRIC_SUCCESS; }

        @JavascriptInterface public void unlock() {
            runOnUiThread(() -> new BiometricPrompt.Builder(c).setTitle(Phone.word(c, "Unlock DayTrack")).setAllowedAuthenticators(LOCKS).build()
                    .authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { js("unlock(true)"); }
                        @Override public void onAuthenticationError(int code, CharSequence why) { js("unlock(false)"); }
                    }));
        }

        // A backup, into Downloads
        @JavascriptInterface public boolean saveFile(String name, String text) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
            try (OutputStream out = getContentResolver().openOutputStream(getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v))) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                return true;
            } catch (Exception e) { return false; }
        }

        // Versions: the build is GitHub's run number
        @JavascriptInterface public int build() {
            try { return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode(); } catch (PackageManager.NameNotFoundException e) { return 0; }
        }

        // The newest build, from the release's page: GitHub's API only allows 60 questions an hour, and a phone network shares those
        @JavascriptInterface public void latest(String tag) {
            if (!tag.matches("[a-z]+")) return;
            new Thread(() -> {
                String build = null;
                try (Scanner s = new Scanner(new URL(RELEASES + "tag/" + tag).openStream(), "UTF-8")) { build = s.findWithinHorizon("(?<=Build )\\d+", 0); } catch (Exception ignored) { }
                js("latest(" + quote(tag) + "," + (build == null ? "0" : build) + ")");
            }).start();
        }

        @JavascriptInterface public void update() { download(); }
    }
}
