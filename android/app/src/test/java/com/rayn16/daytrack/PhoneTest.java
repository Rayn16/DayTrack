package com.rayn16.daytrack;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Application;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Looper;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlarmManager;

import java.io.IOException;
import java.lang.reflect.Method;
import java.net.ServerSocket;
import java.net.Socket;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.TreeMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

// What the phone does with DayTrack closed: a few days go by on a fake clock, and the alarms ring by themselves
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 36, instrumentedPackages = "com.rayn16.daytrack") // so the app reads the fake clock (this class does it with uptimeMillis)
public class PhoneTest {
    private final Application c = RuntimeEnvironment.getApplication();

    @Before
    public void start() {
        ShadowAlarmManager.setAutoSchedule(true);
        SystemClock.setCurrentTimeMillis(at("2026-12-29T14:21"));
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        shadowOf(m).createWidget(DayWidget.class, R.layout.widget_day);
    }

    private static long at(String time) { return LocalDateTime.parse(time).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(); }

    private void until(String time) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(at(time) - SystemClock.uptimeMillis() + 2000)); }

    private static JSONObject item(String title, String body, String... flags) throws Exception {
        JSONObject o = new JSONObject().put("title", title).put("body", body);
        for (String f : flags) o.put(f, true);
        return o;
    }

    private static JSONArray when(String time, String id) { return new JSONArray().put(at(time)).put(id); }

    private static JSONObject habit(String id, String name, String done) throws Exception {
        return new JSONObject().put("id", id).put("name", name).put("days", new JSONArray()).put("done", done).put("share", done.isEmpty() ? 0 : 1);
    }

    private void plan() throws Exception {
        Phone.prefs(c).edit().putString("widget", new JSONObject().put("day", "2026-12-29").put("habits", new JSONArray().put(habit("run", "Run", "")).put(habit("read", "Read", "9:02"))).toString()).apply();
        Reminders.set(c, new JSONObject().put("items", new JSONObject()
                .put("run", item("Run", "Still open today", "task")).put("dentist", item("Dentist", "It's time", "task", "once"))
                .put("pAsr", item("Asr", "Time to pray", "prayer")).put("open", item("Still open today", "", "open")))
                .put("at", new JSONArray().put(when("2026-12-29T15:29", "pAsr")).put(when("2026-12-29T16:00", "dentist")).put(when("2026-12-29T17:30", "run")).put(when("2026-12-29T21:00", "open"))
                        .put(when("2026-12-30T15:30", "pAsr")).put(when("2026-12-30T17:30", "run")).put(when("2026-12-30T21:00", "open"))).toString());
    }

    // {title: text} of what's in the notification shade
    private TreeMap<String, String> shade() {
        TreeMap<String, String> all = new TreeMap<>();
        for (StatusBarNotification s : c.getSystemService(NotificationManager.class).getActiveNotifications())
            all.put(s.getNotification().extras.getString(Notification.EXTRA_TITLE), s.getNotification().extras.getString(Notification.EXTRA_TEXT));
        return all;
    }

    private Notification find(String title) {
        for (StatusBarNotification s : c.getSystemService(NotificationManager.class).getActiveNotifications()) if (title.equals(s.getNotification().extras.getString(Notification.EXTRA_TITLE))) return s.getNotification();
        throw new AssertionError(title + " isn't there: " + shade());
    }

    private void press(String title, String button) throws Exception {
        for (Notification.Action a : find(title).actions) if (button.contentEquals(a.title)) { a.actionIntent.send(); shadowOf(Looper.getMainLooper()).idle(); return; }
        throw new AssertionError(title + " has no " + button);
    }

    private JSONObject habit(int i) { return Phone.object(c, "widget").optJSONArray("habits").optJSONObject(i); }

    @Test
    public void ringsByItself() throws Exception {
        plan();
        until("2026-12-29T15:28"); assertEquals("{}", shade().toString());
        until("2026-12-29T15:29"); assertEquals("{Asr=Time to pray}", shade().toString());
        until("2026-12-29T16:00"); press("Dentist", "10 min"); assertFalse(shade().containsKey("Dentist"));
        until("2026-12-29T16:09"); assertFalse(shade().containsKey("Dentist"));
        until("2026-12-29T16:10"); press("Dentist", "Tomorrow"); assertFalse(shade().containsKey("Dentist"));
        until("2026-12-29T17:30"); assertEquals(2, find("Run").actions.length); press("Run", "Done"); assertEquals("5:30", habit(0).optString("done"));
        until("2026-12-29T21:00"); assertFalse("every habit is done", shade().containsKey("Still open today"));
        until("2026-12-30T15:59"); assertFalse(shade().containsKey("Dentist"));
        until("2026-12-30T16:00"); press("Dentist", "Done");
        until("2026-12-30T21:00"); assertEquals("a new day", "Run, Read", shade().get("Still open today"));
        assertEquals("[tomorrow dentist 2026-12-29 1, done run 2026-12-29 1, done dentist 2026-12-30 1]", said());
        assertEquals("[]", said());
    }

    // What the page gets to hear when it's opened
    private String said() throws Exception {
        JSONArray a = new JSONArray(Reminders.takeActions(c));
        return java.util.stream.IntStream.range(0, a.length()).mapToObj(a::optJSONObject).map(o -> o.optString("action") + " " + o.optString("taskId") + " " + o.optString("date") + " " + o.optInt("days")).collect(Collectors.toList()).toString();
    }

    @Test
    public void afterTheBatteryDied() throws Exception {
        ShadowAlarmManager.setAutoSchedule(false); // off: nothing rings
        plan();
        SystemClock.setCurrentTimeMillis(at("2026-12-29T19:00"));
        ShadowAlarmManager.setAutoSchedule(true);
        Reminders.schedule(c); // PollReceiver does this when the phone starts
        until("2026-12-29T19:01");
        assertEquals("the to-do still counts, the old prayer and habit don't", "{Dentist=It's time}", shade().toString());
        until("2026-12-29T21:00");
        assertEquals("Run", shade().get("Still open today"));
    }

    @Test
    public void bossRingsForAMinute() throws Exception {
        String bosses = new JSONArray().put(new JSONObject().put("at", at("2026-12-29T18:00")).put("until", at("2026-12-29T18:25")).put("title", "The Snooze King").put("body", "50 pushups"))
                .put(new JSONObject().put("at", at("2026-12-30T17:55")).put("until", at("2026-12-30T18:10")).put("title", "The Couch").put("body", "Squats").put("quiet", true)).toString();
        BossAlarm.set(c, bosses);
        until("2026-12-29T18:00");
        assertTrue("loud", (find("The Snooze King").flags & Notification.FLAG_INSISTENT) != 0 && find("The Snooze King").fullScreenIntent != null);
        BossAlarm.set(c, bosses); // a sync in the middle of it doesn't ring it again
        until("2026-12-29T18:02");
        assertTrue("then quiet", (find("The Snooze King").flags & Notification.FLAG_INSISTENT) == 0 && find("The Snooze King").fullScreenIntent == null);
        BossAlarm.stop(c); assertEquals("{}", shade().toString());
        until("2026-12-30T17:55");
        assertEquals("no noise at prayer time", 0, find("The Couch").flags & Notification.FLAG_INSISTENT);
        BossAlarm.stop(c);
        until("2026-12-30T17:58"); assertEquals("{}", shade().toString());
    }

    private ViewGroup widget() { return (ViewGroup) shadowOf(AppWidgetManager.getInstance(c)).getViewFor(1); }

    @Test
    public void tickOnTheWidget() throws Exception {
        plan();
        DayWidget.refresh(c);
        ViewGroup habits = widget().findViewById(R.id.habits);
        assertEquals(2, habits.getChildCount());
        habits.getChildAt(0).performClick(); shadowOf(Looper.getMainLooper()).idle();
        assertEquals("2:21", habit(0).optString("done"));
        assertEquals("2:21", ((TextView) ((ViewGroup) widget().findViewById(R.id.habits)).getChildAt(0).findViewById(R.id.at)).getText().toString());
        ((ViewGroup) widget().findViewById(R.id.habits)).getChildAt(0).performClick(); shadowOf(Looper.getMainLooper()).idle();
        assertEquals("a second tap takes it back", "", habit(0).optString("done"));
        assertEquals("[done run 2026-12-29 1, undo run 2026-12-29 1]", said());
        until("2026-12-30T00:01"); // midnight draws it again
        assertEquals("", ((TextView) ((ViewGroup) widget().findViewById(R.id.habits)).getChildAt(1).findViewById(R.id.at)).getText().toString());
    }

    @Test
    public void opensOnTheRightPage() {
        String home = "https://appassets.androidplatform.net/assets/web/index.html";
        assertEquals(home, loaded(new Intent(Intent.ACTION_MAIN)));
        assertEquals(home + "#/boss", loaded(MainActivity.intent(c, "boss")));
        assertEquals(home + "?add=1", loaded(MainActivity.intent(c, "add")));
        assertEquals("not past the lock without her name", home + "#/gwen", loaded(MainActivity.intent(c, "wake")));
        assertEquals(home, loaded(MainActivity.intent(c, "');alert('")));
    }

    private String loaded(Intent i) {
        try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class, i).setup()) { return shadowOf(web(a.get())).getLastLoadedUrl(); }
    }

    private static WebView web(MainActivity a) { return (WebView) ((ViewGroup) ((ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0); }

    @Test
    public void getsItsUpdate() throws Exception {
        try (ActivityController<MainActivity> a = Robolectric.buildActivity(MainActivity.class).setup()) {
            assertNull("not finished yet", ends(a.get(), 0, DownloadManager.STATUS_RUNNING));
            assertEquals("the browser tries", "https://github.com/Rayn16/DayTrack/releases/download/app/DayTrack.apk", ends(a.get(), 1, DownloadManager.STATUS_FAILED).getDataString());
            Intent ask = ends(a.get(), 2, DownloadManager.STATUS_SUCCESSFUL);
            assertEquals("content://downloads/all_downloads/2 application/vnd.android.package-archive", ask.getDataString() + " " + ask.getType());
            assertTrue("Android's installer may read it", (ask.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
            assertEquals("a second tap drops the first download", 1, shadowOf(c.getSystemService(DownloadManager.class)).getRequestCount());
        }
    }

    // Taps Update, and Android's downloader says how that went. What does DayTrack open?
    private Intent ends(MainActivity a, long id, int how) throws Exception {
        Object page = shadowOf(web(a)).getJavascriptInterface("DayTrackNative");
        Method update = page.getClass().getMethod("update");
        update.setAccessible(true);
        update.invoke(page);
        shadowOf(shadowOf(c.getSystemService(DownloadManager.class)).getRequest(id)).setStatus(how);
        c.sendBroadcast(new Intent(DownloadManager.ACTION_DOWNLOAD_COMPLETE).putExtra(DownloadManager.EXTRA_DOWNLOAD_ID, id));
        shadowOf(Looper.getMainLooper()).idle();
        return shadowOf(a).getNextStartedActivity();
    }

    @Test
    public void steps() throws Exception {
        assertEquals(0, count(5000)); assertEquals(1200, count(6200));
        assertEquals("the phone restarted", 1500, count(300));
        until("2026-12-30T07:00"); assertEquals("a new day", 400, count(700));
        assertEquals(1500, Phone.object(c, "steps").optJSONObject("days").optInt("2026-12-29"));
    }

    private int count(long counter) throws Exception { return Steps.add(c, counter).optJSONObject("days").optInt(Phone.today()); }

    @Test
    public void gwensTexts() throws Exception {
        List<String> asked = new CopyOnWriteArrayList<>();
        ServerSocket pc = new ServerSocket(0);
        new Thread(() -> {
            for (String answer : new String[]{"{\"messages\":[{\"at\":900,\"text\":\"Did you pray Asr?\"}]}", "{\"messages\":[]}"}) {
                try (Socket s = pc.accept()) {
                    StringBuilder got = new StringBuilder();
                    while (got.indexOf("}") < 0) got.append((char) s.getInputStream().read());
                    s.getOutputStream().write(("HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: " + answer.length() + "\r\n\r\n" + answer).getBytes());
                    asked.add(got.substring(0, got.indexOf(" HTTP")) + got.substring(got.indexOf("{")));
                } catch (IOException e) { asked.add(e.toString()); }
            }
        }).start();
        Phone.prefs(c).edit().putString("server", "http://127.0.0.1:" + pc.getLocalPort() + "/dt").putString("key", "k").putLong("after", 500).apply();
        for (int n = 1; n < 3; n++) {
            c.sendBroadcast(new Intent(c, PollReceiver.class));
            shadowOf(Looper.getMainLooper()).idle();
            for (int i = 0; i < 100 && (asked.size() < n || Phone.prefs(c).getLong("after", 0) == 500); i++) Thread.sleep(50);
        }
        assertEquals("the second time it asks for what came after her text", "[POST /dt/.netlify/functions/gwen{\"key\":\"k\",\"after\":500}, POST /dt/.netlify/functions/gwen{\"key\":\"k\",\"after\":900}]", asked.toString());
        assertEquals("{Gwen=Did you pray Asr?}", shade().toString());
    }
}
