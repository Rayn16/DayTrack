package com.rayn16.daytrack;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;

// Records a walk's route. A foreground service, so it goes on with the screen off; the page reads the points with walkPoints(from).
public class WalkService extends Service {
    private static final String CHANNEL = "walk";
    private static final List<JSONArray> points = new ArrayList<>(); // [lat, lon, altitude or -9999, time, accuracy]
    static volatile boolean running;
    private final LocationListener listener = x -> {
        if (x.getAccuracy() > 35) return; // wild guesses
        synchronized (points) { points.add(new JSONArray(java.util.Arrays.asList(x.getLatitude(), x.getLongitude(), x.hasAltitude() ? x.getAltitude() : -9999, x.getTime(), x.getAccuracy()))); }
    };

    static void start(Context c) {
        synchronized (points) { points.clear(); }
        c.startForegroundService(new Intent(c, WalkService.class));
    }

    static void stop(Context c) { c.stopService(new Intent(c, WalkService.class)); }

    static String since(int from) {
        synchronized (points) { return new JSONArray(points.subList(Math.min(Math.max(0, from), points.size()), points.size())).toString(); }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, Phone.word(this, "Walks"), NotificationManager.IMPORTANCE_LOW));
        startForeground(42, Phone.note(this, CHANNEL, Phone.word(this, "Walk"), Phone.word(this, "Recording your route"), "walk").setOngoing(true).build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        if (!running) try {
            getSystemService(LocationManager.class).requestLocationUpdates(LocationManager.GPS_PROVIDER, 3000, 4, listener, Looper.getMainLooper());
            running = true;
        } catch (RuntimeException e) { stopSelf(); } // no GPS, or no permission
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        getSystemService(LocationManager.class).removeUpdates(listener);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
