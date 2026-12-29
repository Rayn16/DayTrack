package com.rayn16.daytrack;

import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

// Quick Settings tiles: "Add task" and "Talk to Gwen" open DayTrack straight there
public class Tiles {
    public static class Add extends TileService {
        @Override public void onStartListening() { ready(this); }
        @Override public void onClick() { open(this, "add"); }
    }

    public static class Gwen extends TileService {
        @Override public void onStartListening() { ready(this); }
        @Override public void onClick() { open(this, "gwen"); }
    }

    private static void ready(TileService s) {
        Tile t = s.getQsTile();
        if (t != null) { t.setState(Tile.STATE_INACTIVE); t.updateTile(); }
    }

    private static void open(TileService s, String page) {
        if (Build.VERSION.SDK_INT >= 34) s.startActivityAndCollapse(MainActivity.open(s, page));
        else s.startActivityAndCollapse(MainActivity.intent(s, page).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
