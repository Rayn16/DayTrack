package com.rayn16.daytrack;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

// The home screen widget: your body with today's parts lit, and a tap on a habit ticks it. The page sends every habit and a month of prayer times
// (widget() in web/app.js); which day it is and which prayer comes next is worked out here, so it's right with the app closed.
public class DayWidget extends AppWidgetProvider {
    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (i.getAction() == null) refresh(c); // midnight, or a prayer time passed
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { refresh(c); }

    // {day, ar, rest, empty, more, names, prayers, habits: [{id, name, days, done, share, steps, zone}]}, with the ticks gone when it's a new day
    private static JSONObject data(Context c) {
        JSONObject w = Phone.object(c, "widget");
        JSONArray habits = w.optJSONArray("habits");
        try {
            if (habits == null) w.put("habits", new JSONArray());
            else if (!Phone.today().equals(w.optString("day"))) {
                w.put("day", Phone.today());
                for (int i = 0; i < habits.length(); i++) habits.getJSONObject(i).put("done", "").put("share", 0);
            }
        } catch (JSONException ignored) { }
        return w;
    }

    private static JSONObject habit(JSONObject w, String id) {
        JSONArray a = w.optJSONArray("habits");
        for (int i = 0; i < a.length(); i++) if (id.equals(a.optJSONObject(i).optString("id"))) return a.optJSONObject(i);
        return null;
    }

    private static boolean today(JSONObject habit) {
        JSONArray days = habit.optJSONArray("days");
        if (days == null || days.length() == 0) return true;
        for (int i = 0; i < days.length(); i++) if (days.optInt(i) == dow()) return true;
        return false;
    }

    private static int dow() { return Integer.parseInt(Phone.time("u", System.currentTimeMillis())) % 7; } // 0 = Sunday, as in the page

    static boolean isDone(Context c, String id) {
        JSONObject l = habit(data(c), id);
        return l != null && !l.optString("done").isEmpty();
    }

    // The habits to do today, for the evening reminder
    static String stillOpen(Context c) {
        JSONObject w = data(c);
        List<String> names = new ArrayList<>();
        for (int i = 0; i < w.optJSONArray("habits").length(); i++) {
            JSONObject l = w.optJSONArray("habits").optJSONObject(i);
            if (today(l) && l.optString("done").isEmpty()) names.add(l.optString("name"));
        }
        return String.join(w.optBoolean("ar") ? "، " : ", ", names);
    }

    static void tick(Context c, String id, boolean done, String day) {
        JSONObject w = data(c), l = habit(w, id);
        if (l != null && day.equals(Phone.today())) try {
            l.put("done", done ? Phone.time("h:mm", System.currentTimeMillis()) : "").put("share", done ? 1 : 0);
            Phone.prefs(c).edit().putString("widget", w.toString()).commit();
        } catch (JSONException ignored) { }
        refresh(c);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m == null ? new int[0] : m.getAppWidgetIds(new ComponentName(c, DayWidget.class));
        if (ids.length == 0) return;
        JSONObject w = data(c);
        for (int id : ids) m.updateAppWidget(id, draw(c, w, m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)));
        // The next time something on it changes by itself. It can wait until the screen is on.
        long night = LocalDate.parse(Phone.today()).plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        JSONArray p = prayer(w);
        long next = Math.min(night, p == null ? Long.MAX_VALUE : p.optLong(0)) + 1000;
        c.getSystemService(AlarmManager.class).setWindow(AlarmManager.RTC, next, 60000, PendingIntent.getBroadcast(c, 0, new Intent(c, DayWidget.class), Phone.UPDATE));
    }

    private static JSONArray prayer(JSONObject w) {
        JSONArray p = w.optJSONArray("prayers");
        for (int i = 0; p != null && i < p.length(); i++) if (p.optJSONArray(i).optLong(0) > System.currentTimeMillis()) return p.optJSONArray(i);
        return null;
    }

    // height: of the widget in dp, 0 when the launcher doesn't say
    static RemoteViews draw(Context c, JSONObject w, int height) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_day);
        PendingIntent open = MainActivity.open(c, "");
        JSONArray habits = w.optJSONArray("habits"), names = w.optJSONArray("names"), next = prayer(w);
        v.setInt(android.R.id.background, "setLayoutDirection", w.optBoolean("ar") ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        v.setOnClickPendingIntent(android.R.id.background, open);
        v.setTextViewText(R.id.day, names == null ? "DayTrack" : names.optString(dow()));
        v.setTextViewText(R.id.prayer, next == null ? "" : next.optString(1));
        boolean low = height >= 88 && height < 150; // no room for the prayer then
        if (low) v.setViewVisibility(R.id.prayer, View.GONE);
        v.setImageViewBitmap(R.id.body, body(c, habits));
        v.removeAllViews(R.id.habits);

        int room = height < 88 ? 20 : (height - (low ? 50 : 74)) / 36, rows = habits.length();
        List<Integer> order = new ArrayList<>();
        // When they don't all fit, the open ones go first
        for (boolean first : rows > room ? new boolean[]{true, false} : new boolean[]{true}) for (int i = 0; i < rows; i++) {
            JSONObject l = habits.optJSONObject(i);
            if (rows <= room || first == (today(l) && l.optString("done").isEmpty())) order.add(i);
        }
        int shown = rows > room ? Math.max(1, room - 1) : rows; // the last row says how many more there are
        for (int i : order.subList(0, shown)) {
            JSONObject l = habits.optJSONObject(i);
            String id = l.optString("id"), done = l.optString("done");
            RemoteViews row = row(c, l.optString("name"), true);
            row.setInt(R.id.fill, "setImageLevel", (int) (l.optDouble("share", 0) * 10000));
            row.setTextViewText(R.id.at, done);
            if (done.isEmpty() && !today(l)) row.setTextViewText(R.id.rest, w.optString("rest"));
            row.setContentDescription(R.id.habit, l.optString("name") + (done.isEmpty() ? "" : ", " + done));
            if (!l.optBoolean("steps")) row.setOnClickPendingIntent(R.id.habit, Reminders.tap(c, done.isEmpty() ? "done" : "undo", id, System.currentTimeMillis()));
            v.addView(R.id.habits, row);
        }
        if (rows == 0) v.addView(R.id.habits, row(c, w.optString("empty", "Open DayTrack to start"), false));
        else if (shown < rows) v.addView(R.id.habits, row(c, w.optString("more").replace("{0}", String.valueOf(rows - shown)), false));
        return v;
    }

    private static RemoteViews row(Context c, String name, boolean box) {
        RemoteViews row = new RemoteViews(c.getPackageName(), R.layout.widget_row);
        row.setTextViewText(R.id.name, name);
        if (!box) row.setViewVisibility(R.id.cell, View.GONE);
        return row;
    }

    // The parts of the body in the order web/figure.bin numbers them (ZONES in web/data.js)
    private static final List<String> PARTS = List.of("head", "neck", "chest", "back", "arms", "core", "hands", "thighs", "calves", "feet", "triceps", "biceps");

    // The same body as in the app, from the front: half of the dots of web/figure.bin, lit where today's habits are done
    static Bitmap body(Context c, JSONArray habits) {
        double[] sum = new double[12], n = new double[12];
        for (int i = 0; i < habits.length(); i++) {
            JSONObject l = habits.optJSONObject(i);
            int part = PARTS.indexOf(l.optString("zone"));
            if (part >= 0 && (today(l) || !l.optString("done").isEmpty())) { sum[part] += l.optDouble("share", 0); n[part]++; }
        }
        double[] lit = new double[12];
        for (int i = 0; i < 12; i++) { // the arm goes with the arms habit, or its halves with the chest and the back
            int from = i < 10 ? i : n[4] > 0 ? 4 : i == 10 ? 2 : 3;
            lit[i] = n[from] == 0 ? 0 : sum[from] / n[from];
        }
        float k = .7f; // pixels for one unit of the figure, 1385 units tall and 620 wide
        Bitmap b = Bitmap.createBitmap((int) (620 * k), (int) (1290 * k), Bitmap.Config.ARGB_8888);
        byte[] file;
        try (InputStream in = c.getAssets().open("web/figure.bin")) { file = in.readAllBytes(); } catch (IOException e) { return b; }
        Canvas on = new Canvas(b);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        ByteBuffer d = ByteBuffer.wrap(file).order(ByteOrder.LITTLE_ENDIAN);
        while (d.remaining() >= 10) {
            float x = d.getShort() / 20f, y = d.getShort() / 20f, z = d.getShort() / 20f, nx = d.get() / 127f, ny = d.get() / 127f, nz = d.get() / 127f;
            double at = lit[d.get()], light = .12 + .74 * Math.max(0, -.42 * nx - .55 * ny + .72 * nz) + .55 * Math.pow(1 - Math.max(nz, 0), 2.5), glow = Math.min(1, light), dim = .2 + .8 * light;
            if (nz < .05) continue; // it faces the other way
            paint.setColor(Color.argb((float) (Math.min(1, nz * 5) * Math.min(1, .4 + .6 * light)), mix(.95 * dim, .72 + .28 * glow, at), mix(.91 * dim, .09 + .27 * glow, at), mix(.86 * dim, .07 + .19 * glow, at)));
            float e = 2400 / (2400 - z) * k;
            on.drawCircle(310 * k + x * e, y * e, (float) (1.9 + 1.3 * light) * k, paint);
        }
        return b;
    }

    private static float mix(double a, double b, double t) { return (float) Math.max(0, Math.min(1, a + (b - a) * t)); }
}
