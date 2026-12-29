package com.rayn16.daytrack;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Reminders and prayer times. The page works out the next month (plan() in web/core.js) and this rings it with the app closed,
// no PC and no internet. Android only ever holds one alarm: the next one. The buttons and the widget's habits end up here too.
public class Reminders extends BroadcastReceiver {
    private static final long MIN = 60000, DAY = 1440 * MIN;

    // {items: {key: {title, body, task?, once?, open?, prayer?}}, at: [[ms, key], …]}
    static synchronized void set(Context c, String plan) {
        // A "Tomorrow" is in the new plan already; a "10 min" still has to ring
        JSONArray later = Phone.list(c, "later"), keep = new JSONArray();
        for (int i = 0; i < later.length(); i++) if (time(later, i) < System.currentTimeMillis() + 11 * MIN) keep.put(later.opt(i));
        Phone.prefs(c).edit().putString("plan", plan).putString("later", keep.toString()).apply();
        schedule(c);
    }

    // Sets the alarm for the first one that hasn't rung. One from while the phone was off is due at once.
    static synchronized void schedule(Context c) {
        long rung = Phone.prefs(c).getLong("rung", 0), next = Long.MAX_VALUE;
        for (JSONArray a : both(c)) for (int i = 0; i < a.length(); i++) if (time(a, i) > rung) next = Math.min(next, time(a, i));
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminders.class), Phone.UPDATE);
        if (next < Long.MAX_VALUE) Phone.alarm(c, next, pi); else pi.cancel();
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (i.getAction() == null) ring(c);
        else act(c, i.getAction(), i.getStringExtra("id"), i.getLongExtra("at", 0));
        schedule(c);
    }

    private static synchronized void ring(Context c) {
        long now = System.currentTimeMillis() + 1000, rung = Phone.prefs(c).getLong("rung", 0);
        Phone.prefs(c).edit().putLong("rung", now).commit(); // first, so nothing can ring twice
        JSONObject items = Phone.object(c, "plan").optJSONObject("items");
        JSONArray left = new JSONArray();
        for (JSONArray a : both(c)) for (int i = 0; i < a.length(); i++) {
            long at = time(a, i);
            String id = a.optJSONArray(i).optString(1);
            long was = a.optJSONArray(i).optLong(2); // put off: when it first was
            if (at > now) { if (was > 0) left.put(a.opt(i)); continue; }
            JSONObject item = items == null ? null : items.optJSONObject(id);
            // The phone was off: a to-do still rings hours later, anything else is old news
            if (at > rung && item != null && now - at < (item.optBoolean("once") ? 12 * 60 : 15) * MIN) show(c, id, item, was > 0 ? was : at);
        }
        Phone.prefs(c).edit().putString("later", left.toString()).apply();
    }

    private static void show(Context c, String id, JSONObject item, long at) {
        boolean task = item.optBoolean("task"), once = item.optBoolean("once"), prayer = item.optBoolean("prayer");
        String body = item.optBoolean("open") ? DayWidget.stillOpen(c) : item.optString("body");
        if (body.isEmpty() || once && tickedHere(c, id) || DayWidget.isDone(c, id)) return;
        String channel = prayer ? Phone.PRAYER : Phone.REMINDERS;
        Notification.Builder n = Phone.note(c, channel, item.optString("title"), body, "");
        if (task) n.addAction(button(c, "done", "Done", id, at)).addAction(button(c, "later", "10 min", id, at));
        if (once) n.addAction(button(c, "tomorrow", "Tomorrow", id, at));
        Phone.show(c, channel, prayer ? "prayer" : id, n); // the same task or the next prayer takes the old one's place
    }

    private static Notification.Action button(Context c, String what, String label, String id, long at) {
        return new Notification.Action.Builder(null, Phone.word(c, label), tap(c, what, id, at)).build();
    }

    // The address and the day keep every button and habit apart, so a tap can't reach another one
    static PendingIntent tap(Context c, String what, String id, long at) {
        return PendingIntent.getBroadcast(c, (int) (at / DAY), new Intent(c, Reminders.class).setAction(what).setData(Uri.fromParts("daytrack", id, null))
                .putExtra("id", id).putExtra("at", at), Phone.UPDATE);
    }

    // at: when the reminder was for, or the day the widget was showing. The page does the real change when it's opened next.
    private static synchronized void act(Context c, String what, String id, long at) {
        long now = System.currentTimeMillis();
        c.getSystemService(NotificationManager.class).cancel(id, 1);
        if (what.equals("later")) { ringAgain(c, id, now + 10 * MIN, at); return; }
        long days = 1;
        while (at + days * DAY <= now) days++;
        if (what.equals("tomorrow")) ringAgain(c, id, at + days * DAY, at + days * DAY);
        else DayWidget.tick(c, id, what.equals("done"), Phone.day(at));
        try {
            JSONArray a = Phone.list(c, "actions");
            a.put(new JSONObject().put("action", what).put("taskId", id).put("date", Phone.day(at)).put("days", days).put("at", now));
            Phone.prefs(c).edit().putString("actions", a.toString()).commit();
        } catch (JSONException ignored) { }
    }

    static synchronized String takeActions(Context c) {
        String a = Phone.prefs(c).getString("actions", "[]");
        Phone.prefs(c).edit().remove("actions").commit();
        return a;
    }

    // A to-do ticked on its reminder, that the page hasn't heard about yet
    private static boolean tickedHere(Context c, String id) {
        JSONArray a = Phone.list(c, "actions");
        for (int i = 0; i < a.length(); i++) if (id.equals(a.optJSONObject(i).optString("taskId")) && "done".equals(a.optJSONObject(i).optString("action"))) return true;
        return false;
    }

    private static void ringAgain(Context c, String id, long at, long was) {
        Phone.prefs(c).edit().putString("later", Phone.list(c, "later").put(new JSONArray().put(at).put(id).put(was)).toString()).commit();
    }

    // The plan's times and the ones put off
    private static JSONArray[] both(Context c) {
        JSONArray at = Phone.object(c, "plan").optJSONArray("at");
        return new JSONArray[]{at == null ? new JSONArray() : at, Phone.list(c, "later")};
    }

    private static long time(JSONArray a, int i) { return a.optJSONArray(i).optLong(0); }
}
