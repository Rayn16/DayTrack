package com.rayn16.daytrack;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

// The home screen widget: the track, with a tap on a lane to tick it. The page sends every lane and a month of prayer times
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

    // {day, ar, rest, empty, more, names, prayers, lanes: [{id, name, days, done, share, steps}]}, with the ticks gone when it's a new day
    private static JSONObject data(Context c) {
        JSONObject w = Phone.object(c, "widget");
        JSONArray lanes = w.optJSONArray("lanes");
        try {
            if (lanes == null) w.put("lanes", new JSONArray());
            else if (!Phone.today().equals(w.optString("day"))) {
                w.put("day", Phone.today());
                for (int i = 0; i < lanes.length(); i++) lanes.getJSONObject(i).put("done", "").put("share", 0);
            }
        } catch (JSONException ignored) { }
        return w;
    }

    private static JSONObject lane(JSONObject w, String id) {
        JSONArray a = w.optJSONArray("lanes");
        for (int i = 0; i < a.length(); i++) if (id.equals(a.optJSONObject(i).optString("id"))) return a.optJSONObject(i);
        return null;
    }

    private static boolean today(JSONObject lane) {
        JSONArray days = lane.optJSONArray("days");
        if (days == null || days.length() == 0) return true;
        for (int i = 0; i < days.length(); i++) if (days.optInt(i) == dow()) return true;
        return false;
    }

    private static int dow() { return Integer.parseInt(Phone.time("u", System.currentTimeMillis())) % 7; } // 0 = Sunday, as in the page

    static boolean isDone(Context c, String id) {
        JSONObject l = lane(data(c), id);
        return l != null && !l.optString("done").isEmpty();
    }

    // The lanes to do today, for the evening reminder
    static String stillOpen(Context c) {
        JSONObject w = data(c);
        List<String> names = new ArrayList<>();
        for (int i = 0; i < w.optJSONArray("lanes").length(); i++) {
            JSONObject l = w.optJSONArray("lanes").optJSONObject(i);
            if (today(l) && l.optString("done").isEmpty()) names.add(l.optString("name"));
        }
        return String.join(w.optBoolean("ar") ? "، " : ", ", names);
    }

    static void tick(Context c, String id, boolean done, String day) {
        JSONObject w = data(c), l = lane(w, id);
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
        JSONArray lanes = w.optJSONArray("lanes"), names = w.optJSONArray("names"), next = prayer(w);
        v.setInt(android.R.id.background, "setLayoutDirection", w.optBoolean("ar") ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        v.setOnClickPendingIntent(android.R.id.background, open);
        v.setTextViewText(R.id.day, names == null ? "DayTrack" : names.optString(dow()));
        v.setTextViewText(R.id.prayer, next == null ? "" : next.optString(1));
        v.removeAllViews(R.id.lanes);

        int room = height < 88 ? 20 : (height - 52) / 36, rows = lanes.length();
        List<Integer> order = new ArrayList<>();
        // When they don't all fit, the open ones go first
        for (boolean first : rows > room ? new boolean[]{true, false} : new boolean[]{true}) for (int i = 0; i < rows; i++) {
            JSONObject l = lanes.optJSONObject(i);
            if (rows <= room || first == (today(l) && l.optString("done").isEmpty())) order.add(i);
        }
        int shown = rows > room ? Math.max(1, room - 1) : rows; // the last row says how many more there are
        for (int i : order.subList(0, shown)) {
            JSONObject l = lanes.optJSONObject(i);
            String id = l.optString("id"), done = l.optString("done");
            RemoteViews row = row(c, String.valueOf(i + 1), l.optString("name"));
            row.setInt(R.id.fill, "setImageLevel", (int) (l.optDouble("share", 0) * 10000));
            row.setTextViewText(R.id.at, done);
            row.setTextViewText(R.id.rest, done.isEmpty() && !today(l) ? w.optString("rest") : "");
            row.setContentDescription(R.id.lane, l.optString("name") + (done.isEmpty() ? "" : ", " + done));
            if (!l.optBoolean("steps")) row.setOnClickPendingIntent(R.id.lane, Reminders.tap(c, done.isEmpty() ? "done" : "undo", id, System.currentTimeMillis()));
            v.addView(R.id.lanes, row);
        }
        if (rows == 0) v.addView(R.id.lanes, row(c, "", w.optString("empty", "Open DayTrack to start")));
        else if (shown < rows) v.addView(R.id.lanes, row(c, "", w.optString("more").replace("{0}", String.valueOf(rows - shown))));
        return v;
    }

    private static RemoteViews row(Context c, String n, String name) {
        RemoteViews row = new RemoteViews(c.getPackageName(), R.layout.widget_lane);
        row.setTextViewText(R.id.n, n);
        row.setTextViewText(R.id.name, name);
        if (n.isEmpty()) row.setViewVisibility(R.id.cell, View.GONE);
        return row;
    }
}
