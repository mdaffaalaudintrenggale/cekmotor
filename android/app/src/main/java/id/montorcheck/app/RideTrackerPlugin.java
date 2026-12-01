package id.montorcheck.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Jembatan antara WebView dan RideTrackingService.
 * Perekaman sepenuhnya dipegang service native, jadi tetap jalan saat aplikasi
 * di latar belakang atau layar dimatikan.
 */
@CapacitorPlugin(
    name = "RideTracker",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class RideTrackerPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();
        RideTrackerStore.ensureLoaded(context);

        if (
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            call.reject("Izin lokasi belum diberikan.");
            return;
        }

        if (!RideTrackerStore.active) {
            RideTrackerStore.reset();
            RideTrackerStore.motorName = call.getString("motorName", "");
            RideTrackerStore.startedAt = System.currentTimeMillis();
            RideTrackerStore.endedAt = 0L;
            RideTrackerStore.active = true;
            RideTrackerStore.save(context);

            Intent intent = new Intent(context, RideTrackingService.class)
                .setAction(RideTrackingService.ACTION_START)
                .putExtra(RideTrackingService.EXTRA_MOTOR, RideTrackerStore.motorName)
                .putExtra(RideTrackingService.EXTRA_NEW_SESSION, true);
            ContextCompat.startForegroundService(context, intent);
        }

        call.resolve(statusJson(0));
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        final Context context = getContext();
        RideTrackerStore.ensureLoaded(context);
        new Handler(Looper.getMainLooper()).post(() -> {
            RideTrackingService service = RideTrackingService.getInstance();
            if (service != null) {
                service.finishTracking();
            } else {
                RideTrackerStore.active = false;
                if (RideTrackerStore.endedAt == 0L) {
                    RideTrackerStore.endedAt = System.currentTimeMillis();
                }
                RideTrackerStore.speedKmh = 0.0;
                RideTrackerStore.save(context);
            }
            call.resolve(statusJson(0));
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        RideTrackerStore.ensureLoaded(getContext());
        Integer from = call.getInt("from", 0);
        call.resolve(statusJson(from != null ? from : 0));
    }

    @PluginMethod
    public void clear(PluginCall call) {
        RideTrackerStore.ensureLoaded(getContext());
        RideTrackingService service = RideTrackingService.getInstance();
        if (service != null) {
            service.finishTracking();
        }
        RideTrackerStore.reset();
        RideTrackerStore.save(getContext());
        call.resolve();
    }

    /** Menambahkan kilometer secara manual ke perjalanan yang sedang direkam. */
    @PluginMethod
    public void addDistance(PluginCall call) {
        Context context = getContext();
        RideTrackerStore.ensureLoaded(context);
        Double km = call.getDouble("km");
        if (km == null || km.isNaN() || km <= 0 || km > 1000) {
            call.reject("Jumlah kilometer tidak valid.");
            return;
        }
        synchronized (RideTrackerStore.LOCK) {
            RideTrackerStore.distanceKm = Math.max(0.0, RideTrackerStore.distanceKm + km);
        }
        RideTrackerStore.save(context);
        RideTrackingService service = RideTrackingService.getInstance();
        if (service != null) {
            new Handler(Looper.getMainLooper()).post(service::refreshNotification);
        }
        call.resolve(statusJson(0));
    }

    /** Meminta agar sistem tidak mematikan layanan GPS saat layar mati. */
    @PluginMethod
    public void requestIgnoreBatteryOptimizations(PluginCall call) {
        Context context = getContext();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            call.resolve();
            return;
        }
        android.os.PowerManager pm =
            (android.os.PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null && pm.isIgnoringBatteryOptimizations(context.getPackageName())) {
            call.resolve();
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
                call.resolve();
            } catch (Exception ignored) {
                call.reject("Tidak bisa membuka pengaturan baterai.");
            }
        }
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve();
            return;
        }
        if (
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        ) {
            call.resolve();
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsCallback");
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", getContext().getPackageName(), null)
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Tidak bisa membuka pengaturan aplikasi.");
        }
    }

    private JSObject statusJson(int from) {
        JSObject result = new JSObject();
        synchronized (RideTrackerStore.LOCK) {
            long now = System.currentTimeMillis();

            // Sesi yang sudah lama tidak menerima titik GPS (misalnya HP dimatikan
            // beberapa jam) ditutup otomatis supaya tidak muncul sebagai perjalanan
            // aktif dengan durasi berhari-hari.
            if (
                RideTrackerStore.active &&
                RideTrackerStore.startedAt > 0L &&
                (
                    (RideTrackerStore.lastFixAt > 0L && now - RideTrackerStore.lastFixAt > 15 * 60 * 1000L) ||
                    now - RideTrackerStore.startedAt > 6 * 60 * 60 * 1000L
                )
            ) {
                RideTrackerStore.active = false;
                RideTrackerStore.endedAt = RideTrackerStore.lastFixAt > 0L
                    ? RideTrackerStore.lastFixAt
                    : now;
                RideTrackerStore.speedKmh = 0.0;
                RideTrackerStore.save(getContext());
            }

            long started = RideTrackerStore.startedAt;
            long ended = RideTrackerStore.active
                ? now
                : (RideTrackerStore.endedAt > 0L ? RideTrackerStore.endedAt : now);
            double durationSec = started > 0L ? Math.max(0.0, (ended - started) / 1000.0) : 0.0;
            boolean stale = now - RideTrackerStore.lastFixAt > 6000L;

            int size = RideTrackerStore.points.size();
            int start = Math.max(0, Math.min(from, size));
            JSArray points = new JSArray();
            for (int i = start; i < size; i++) {
                double[] point = RideTrackerStore.points.get(i);
                JSArray pair = new JSArray();
                pair.put(Double.valueOf(point[0]));
                pair.put(Double.valueOf(point[1]));
                points.put(pair);
            }

            result.put("active", RideTrackerStore.active);
            result.put("pending", RideTrackerStore.hasPending());
            result.put("startedAt", started);
            result.put("endedAt", RideTrackerStore.endedAt);
            result.put("distanceKm", RideTrackerStore.distanceKm);
            result.put("durationSec", durationSec);
            result.put("speedKmh", RideTrackerStore.active && !stale ? RideTrackerStore.speedKmh : 0.0);
            result.put("maxSpeedKmh", RideTrackerStore.maxSpeedKmh);
            result.put("motorName", RideTrackerStore.motorName);
            result.put("hasFix", RideTrackerStore.lastFixAt > 0L);
            result.put("lastLat", RideTrackerStore.lastLat);
            result.put("lastLng", RideTrackerStore.lastLng);
            result.put("accuracy", RideTrackerStore.lastAccuracy);
            result.put("pointCount", size);
            result.put("points", points);
        }
        return result;
    }
}
