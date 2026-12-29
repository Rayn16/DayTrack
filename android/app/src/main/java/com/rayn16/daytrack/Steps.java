package com.rayn16.daytrack;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.HandlerThread;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Iterator;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

// Steps per day. The sensor counts since the phone started, so each day remembers where it began.
final class Steps {
    // Asks the sensor (up to 3 s, never on the main thread) and gives {today, days: {date: steps}}, or null without a sensor or permission
    static String read(Context c) {
        SensorManager sm = c.getSystemService(SensorManager.class);
        Sensor s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (s == null || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) return "null";
        CountDownLatch got = new CountDownLatch(1);
        float[] count = {-1};
        SensorEventListener l = new SensorEventListener() {
            public void onSensorChanged(SensorEvent e) { count[0] = e.values[0]; got.countDown(); }
            public void onAccuracyChanged(Sensor x, int a) { }
        };
        HandlerThread t = new HandlerThread("steps");
        t.start();
        sm.registerListener(l, s, SensorManager.SENSOR_DELAY_NORMAL, new Handler(t.getLooper()));
        try { got.await(3, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        sm.unregisterListener(l);
        t.quitSafely();
        try {
            JSONObject st = count[0] >= 0 ? add(c, (long) count[0]) : Phone.object(c, "steps"), days = st.optJSONObject("days");
            if (days == null) days = new JSONObject();
            return new JSONObject().put("today", days.optLong(Phone.today())).put("days", days).toString();
        } catch (JSONException e) { return "null"; }
    }

    // Saved: {date, first: the counter when the day began, last: its latest value, carried: today's steps from before a restart, days}
    static synchronized JSONObject add(Context c, long counter) throws JSONException {
        JSONObject st = Phone.object(c, "steps"), days = st.optJSONObject("days");
        if (days == null) days = new JSONObject();
        String today = Phone.today(), oldest = Phone.day(System.currentTimeMillis() - 29 * 86400000L);
        long first = st.optLong("first", counter), last = st.optLong("last", counter), carried = st.optLong("carried");
        if (!today.equals(st.optString("date"))) { carried = 0; first = counter >= last ? last : 0; } // a new day goes on from the last reading
        else if (counter < last) { carried += last - first; first = 0; } // the phone restarted: the counter began again at 0
        days.put(today, carried + counter - first);
        for (Iterator<String> k = days.keys(); k.hasNext(); ) if (k.next().compareTo(oldest) < 0) k.remove();
        st.put("date", today).put("first", first).put("last", counter).put("carried", carried).put("days", days);
        Phone.prefs(c).edit().putString("steps", st.toString()).apply();
        return st;
    }
}
