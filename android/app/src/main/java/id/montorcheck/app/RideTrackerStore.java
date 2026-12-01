package id.montorcheck.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;

/**
 * Keadaan perekaman GPS yang dipakai bersama oleh RideTrackingService dan RideTrackerPlugin.
 * Disimpan berkala ke SharedPreferences supaya perjalanan tidak hilang kalau proses aplikasi
 * dimatikan sistem saat layar mati.
 */
public final class RideTrackerStore {

    public static final Object LOCK = new Object();

    private static final String PREFS = "montorcheck_ride";
    private static final String KEY_ACTIVE = "active";
    private static final String KEY_STARTED = "startedAt";
    private static final String KEY_ENDED = "endedAt";
    private static final String KEY_DISTANCE = "distanceKm";
    private static final String KEY_MAX = "maxSpeedKmh";
    private static final String KEY_MOTOR = "motorName";
    private static final String KEY_LAST_LAT = "lastLat";
    private static final String KEY_LAST_LNG = "lastLng";
    private static final String KEY_ACCURACY = "lastAccuracy";
    private static final String KEY_LAST_FIX = "lastFixAt";
    private static final String KEY_POINTS = "points";

    public static boolean active = false;
    public static long startedAt = 0L;
    public static long endedAt = 0L;
    public static double distanceKm = 0.0;
    public static double speedKmh = 0.0;
    public static double maxSpeedKmh = 0.0;
    public static double lastLat = 0.0;
    public static double lastLng = 0.0;
    public static double lastAccuracy = 0.0;
    public static long lastFixAt = 0L;
    public static String motorName = "";
    public static final ArrayList<double[]> points = new ArrayList<>();

    private static boolean loaded = false;

    private RideTrackerStore() {}

    public static void ensureLoaded(Context context) {
        if (loaded) return;
        loaded = true;
        load(context);
    }

    public static void reset() {
        synchronized (LOCK) {
            active = false;
            startedAt = 0L;
            endedAt = 0L;
            distanceKm = 0.0;
            speedKmh = 0.0;
            maxSpeedKmh = 0.0;
            lastLat = 0.0;
            lastLng = 0.0;
            lastAccuracy = 0.0;
            lastFixAt = 0L;
            motorName = "";
            points.clear();
        }
    }

    public static boolean hasPending() {
        synchronized (LOCK) {
            return !active && startedAt > 0L && endedAt > 0L && !points.isEmpty();
        }
    }

    public static int pointCount() {
        synchronized (LOCK) {
            return points.size();
        }
    }

    public static void addPoint(double lat, double lng) {
        synchronized (LOCK) {
            points.add(new double[] { lat, lng });
        }
    }

    public static void save(Context context) {
        synchronized (LOCK) {
            JSONArray arr = new JSONArray();
            for (double[] p : points) {
                JSONArray pair = new JSONArray();
                pair.put(Double.valueOf(p[0]));
                pair.put(Double.valueOf(p[1]));
                arr.put(pair);
            }
            SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            sp.edit()
                .putBoolean(KEY_ACTIVE, active)
                .putLong(KEY_STARTED, startedAt)
                .putLong(KEY_ENDED, endedAt)
                .putFloat(KEY_DISTANCE, (float) distanceKm)
                .putFloat(KEY_MAX, (float) maxSpeedKmh)
                .putString(KEY_MOTOR, motorName)
                .putFloat(KEY_LAST_LAT, (float) lastLat)
                .putFloat(KEY_LAST_LNG, (float) lastLng)
                .putFloat(KEY_ACCURACY, (float) lastAccuracy)
                .putLong(KEY_LAST_FIX, lastFixAt)
                .putString(KEY_POINTS, arr.toString())
                .apply();
        }
    }

    private static void load(Context context) {
        synchronized (LOCK) {
            SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            active = sp.getBoolean(KEY_ACTIVE, false);
            startedAt = sp.getLong(KEY_STARTED, 0L);
            endedAt = sp.getLong(KEY_ENDED, 0L);
            distanceKm = sp.getFloat(KEY_DISTANCE, 0f);
            maxSpeedKmh = sp.getFloat(KEY_MAX, 0f);
            motorName = sp.getString(KEY_MOTOR, "");
            lastLat = sp.getFloat(KEY_LAST_LAT, 0f);
            lastLng = sp.getFloat(KEY_LAST_LNG, 0f);
            lastAccuracy = sp.getFloat(KEY_ACCURACY, 0f);
            lastFixAt = sp.getLong(KEY_LAST_FIX, 0L);
            speedKmh = 0.0;
            points.clear();
            try {
                JSONArray arr = new JSONArray(sp.getString(KEY_POINTS, "[]"));
                for (int i = 0; i < arr.length(); i++) {
                    JSONArray pair = arr.optJSONArray(i);
                    if (pair != null && pair.length() >= 2) {
                        points.add(new double[] { pair.optDouble(0), pair.optDouble(1) });
                    }
                }
            } catch (Exception ignored) {
                // data rusak, mulai dari kosong
            }
        }
    }
}
