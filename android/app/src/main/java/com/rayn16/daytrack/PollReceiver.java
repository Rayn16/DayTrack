package com.rayn16.daytrack;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

// Every 15 minutes, and after a restart or an update: count the steps, fetch what Gwen texted from the PC, and draw the widget again
public class PollReceiver extends BroadcastReceiver {
    static void schedule(Context c) {
        c.getSystemService(AlarmManager.class).setInexactRepeating(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + AlarmManager.INTERVAL_FIFTEEN_MINUTES,
                AlarmManager.INTERVAL_FIFTEEN_MINUTES, PendingIntent.getBroadcast(c, 2, new Intent(c, PollReceiver.class), Phone.UPDATE));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        PendingResult done = goAsync();
        new Thread(() -> {
            try {
                if (i.getAction() != null) { schedule(c); Reminders.schedule(c); BossAlarm.schedule(c); } // Android forgot every alarm
                DayWidget.refresh(c);
                Steps.read(c);
                texts(c);
            } finally { done.finish(); }
        }).start();
    }

    private static void texts(Context c) {
        String pc = Phone.prefs(c).getString("server", "");
        if (pc.isEmpty()) return;
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(pc + "/.netlify/functions/outbox?auth=" + Phone.id(c)).openConnection();
            h.setConnectTimeout(8000);
            h.setReadTimeout(8000);
            try (InputStream in = h.getInputStream()) {
                JSONArray a = new JSONArray(new String(in.readAllBytes(), StandardCharsets.UTF_8));
                for (int i = 0; i < a.length(); i++) {
                    JSONObject m = a.getJSONObject(i);
                    if (m.optBoolean("gwen")) Phone.show(c, Phone.GWEN, "gwen", Phone.note(c, Phone.GWEN, "Gwen", m.optString("body"), "gwen"));
                }
            } finally { h.disconnect(); }
        } catch (Exception ignored) { } // the PC is off: they wait there
    }
}
