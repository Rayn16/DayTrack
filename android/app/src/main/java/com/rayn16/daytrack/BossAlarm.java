package com.rayn16.daytrack;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

// The daily boss: at its time the phone rings like an alarm, also on silent, for a minute or until DayTrack is opened.
// After that a quiet notification stays until the time is up. The page sends the next bosses: [{at, until, title, body, quiet}]
public class BossAlarm extends BroadcastReceiver {
    private static final String LOUD = "boss_battle", QUIET = "boss_quiet"; // a channel keeps its first sound, so a new sound needs a new name
    private static final int ID = 7;

    static void set(Context c, String json) {
        Phone.prefs(c).edit().putString("boss", json).apply();
        schedule(c);
    }

    static void stop(Context c) { c.getSystemService(NotificationManager.class).cancel(ID); }

    // The first boss that hasn't rung and isn't over. due: only one that's here now
    private static JSONObject next(Context c, boolean due) {
        long now = System.currentTimeMillis(), rung = Phone.prefs(c).getLong("bossRung", 0);
        JSONArray a = Phone.list(c, "boss");
        JSONObject first = null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject b = a.optJSONObject(i);
            long at = b.optLong("at");
            if (at > rung && b.optLong("until") > now && !(due && at > now + 1000) && (first == null || at < first.optLong("at"))) first = b;
        }
        return first;
    }

    static void schedule(Context c) {
        PendingIntent pi = PendingIntent.getBroadcast(c, ID, new Intent(c, BossAlarm.class), Phone.UPDATE);
        JSONObject b = next(c, false);
        if (b != null) Phone.alarm(c, b.optLong("at"), pi); else pi.cancel();
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (i.getAction() != null) { // a minute later
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            for (android.service.notification.StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == ID) {
                Notification n = s.getNotification();
                nm.cancel(ID);
                show(c, String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE)), String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)), i.getLongExtra("until", 0), false);
            }
            return;
        }
        JSONObject b = next(c, true);
        if (b != null) {
            Phone.prefs(c).edit().putLong("bossRung", b.optLong("at")).apply();
            long until = b.optLong("until");
            show(c, b.optString("title"), b.optString("body"), until, !b.optBoolean("quiet"));
            Phone.alarm(c, System.currentTimeMillis() + 60000, PendingIntent.getBroadcast(c, ID, new Intent(c, BossAlarm.class).setAction("hush").putExtra("until", until), Phone.UPDATE));
        }
        schedule(c);
    }

    private static void show(Context c, String title, String body, long until, boolean loud) {
        long left = until - System.currentTimeMillis();
        if (left <= 0) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(loud ? LOUD : QUIET, Phone.word(c, loud ? "Boss fights" : "Boss fights, quiet"), loud ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_LOW);
        if (loud) {
            ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.boss_battle), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.setVibrationPattern(new long[]{0, 900, 250, 900, 250, 900, 250, 1500});
        }
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        PendingIntent open = MainActivity.open(c, "boss");
        Notification.Builder b = Phone.note(c, loud ? LOUD : QUIET, title, body, "boss").setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC)
                .setTimeoutAfter(left).setWhen(until).setUsesChronometer(true).setChronometerCountDown(true);
        if (loud) b.setFullScreenIntent(open, true);
        Notification n = b.build();
        if (loud) n.flags |= Notification.FLAG_INSISTENT; // the sound repeats
        nm.notify(ID, n);
    }
}
