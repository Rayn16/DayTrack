package com.rayn16.daytrack;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;

// Small things every part of the app needs: what's saved, this phone's id, today's date, the page's words, alarms and notifications
final class Phone {
    static final String REMINDERS = "reminders", PRAYER = "prayer", GWEN = "gwen"; // notification channels, so each can be silenced in Android's settings
    static final int UPDATE = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("daytrack", Context.MODE_PRIVATE); }

    static JSONObject object(Context c, String key) {
        try { return new JSONObject(prefs(c).getString(key, "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    static JSONArray list(Context c, String key) {
        try { return new JSONArray(prefs(c).getString(key, "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    // What the PC files Gwen's texts under
    static synchronized String id(Context c) {
        String id = prefs(c).getString("id", null);
        if (id == null) prefs(c).edit().putString("id", id = UUID.randomUUID().toString().replace("-", "")).apply();
        return id;
    }

    static String time(String as, long ms) { return new SimpleDateFormat(as, Locale.US).format(new Date(ms)); }

    static String day(long ms) { return time("yyyy-MM-dd", ms); }

    static String today() { return day(System.currentTimeMillis()); }

    // The app's language can differ from the phone's, so the page sends its own words for these (Bridge.words)
    static String word(Context c, String s) { return object(c, "words").optString(s, s); }

    static void alarm(Context c, long at, PendingIntent pi) {
        c.getSystemService(AlarmManager.class).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, Math.max(at, System.currentTimeMillis() + 1000), pi);
    }

    // A notification that opens `page` of the app when it's tapped
    static Notification.Builder note(Context c, String channel, String title, String body, String page) {
        return new Notification.Builder(c, channel).setSmallIcon(R.drawable.ic_notification).setColor(c.getColor(R.color.track))
                .setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true).setContentIntent(MainActivity.open(c, page));
    }

    static void show(Context c, String channel, String tag, Notification.Builder n) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        for (String old : new String[]{"boss", "focus", "now_next"}) nm.deleteNotificationChannel(old); // from DayTrack 1
        String name = channel.equals(REMINDERS) ? "Reminders" : channel.equals(PRAYER) ? "Prayer times" : "Gwen";
        nm.createNotificationChannel(new NotificationChannel(channel, word(c, name), NotificationManager.IMPORTANCE_HIGH));
        nm.notify(tag, 1, n.build());
    }
}
