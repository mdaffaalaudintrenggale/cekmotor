package id.montorcheck.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import java.util.Locale;

/**
 * Merekam perjalanan lewat GPS di latar belakang dengan foreground service.
 * Notifikasi berjalan menampilkan jarak, kecepatan, dan durasi supaya bisa
 * dilihat tanpa membuka aplikasi.
 */
public class RideTrackingService extends Service implements LocationListener {

    public static final String ACTION_START = "id.montorcheck.app.action.RIDE_START";
    public static final String ACTION_STOP = "id.montorcheck.app.action.RIDE_STOP";
    public static final String EXTRA_MOTOR = "motorName";
    /** Ditandai oleh plugin saat perjalanan baru dimulai, supaya pop-up hanya muncul sekali. */
    public static final String EXTRA_NEW_SESSION = "newSession";

    private static final String CHANNEL_ID = "ride_tracking";
    private static final String CHANNEL_ALERT = "ride_alerts";
    /** Kanal khusus pop-up pembuka; dipisah supaya bisa bersuara penuh. */
    private static final String CHANNEL_START = "ride_start";
    private static final int NOTIF_ONGOING = 7301;
    private static final int NOTIF_DONE = 7302;
    private static final int NOTIF_ALERT = 7303;

    private static RideTrackingService instance;

    private LocationManager locationManager;
    private PowerManager.WakeLock wakeLock;
    private long lastNotificationAt = 0L;
    private long lastSaveAt = 0L;
    private int pointsAtLastSave = 0;
    private boolean locationRequested = false;

    /** Mengawasi perekaman selama perjalanan: wakelock dan listener GPS dinyalakan ulang. */
    private final Handler watchdogHandler = new Handler(Looper.getMainLooper());
    private final Runnable watchdog = new Runnable() {
        @Override
        public void run() {
            if (!RideTrackerStore.active) return;
            acquireWakeLock();
            if (
                ContextCompat.checkSelfPermission(
                    RideTrackingService.this,
                    android.Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
            ) {
                if (locationManager == null || !locationRequested) {
                    startLocationUpdates();
                }
                long now = System.currentTimeMillis();
                if (RideTrackerStore.lastFixAt == 0L || now - RideTrackerStore.lastFixAt > 30000L) {
                    requestFreshFix();
                }
            }
            updateOngoingNotification();
            watchdogHandler.postDelayed(this, 20000L);
        }
    };

    public static RideTrackingService getInstance() {
        return instance;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        RideTrackerStore.ensureLoaded(this);
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        boolean newSession = false;

        if (ACTION_STOP.equals(action)) {
            finishTracking();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(action)) {
            if (intent != null && intent.hasExtra(EXTRA_MOTOR)) {
                RideTrackerStore.motorName = intent.getStringExtra(EXTRA_MOTOR);
            }
            newSession = intent != null && intent.getBooleanExtra(EXTRA_NEW_SESSION, false);
            if (!RideTrackerStore.active) {
                RideTrackerStore.startedAt = System.currentTimeMillis();
                RideTrackerStore.endedAt = 0L;
                RideTrackerStore.active = true;
                newSession = true;
            }
        }

        // Restart dari sistem tanpa sesi aktif: tidak perlu lanjut.
        if (!RideTrackerStore.active) {
            stopSelf();
            return START_NOT_STICKY;
        }

        startAsForeground();
        acquireWakeLock();
        startLocationUpdates();
        startWatchdog();
        RideTrackerStore.save(this);
        if (newSession) {
            postStartAlert();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        instance = null;
        stopWatchdog();
        stopLocationUpdates();
        releaseWakeLock();
        RideTrackerStore.save(this);
        // Sistem boleh mematikan layanan kapan saja; kalau perjalanan masih
        // berjalan, minta layanan dinyalakan lagi sebentar lagi.
        if (RideTrackerStore.active) {
            scheduleRestart();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Aplikasi di-swipe dari daftar terbaru. Jangan hentikan perekaman:
        // pastikan notifikasi tetap hidup dan jadwalkan penyalaan ulang service
        // kalau sistem sempat mematikannya.
        if (RideTrackerStore.active) {
            updateOngoingNotification();
            scheduleRestart();
        }
        super.onTaskRemoved(rootIntent);
    }

    /** Menyegarkan notifikasi dari luar, misalnya setelah kilometer ditambah manual. */
    public void refreshNotification() {
        updateOngoingNotification();
    }

    private void scheduleRestart() {
        try {
            Intent restart = new Intent(getApplicationContext(), RideTrackingService.class)
                .setAction(ACTION_START);
            PendingIntent pending = PendingIntent.getService(
                this,
                21,
                restart,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (am == null) return;
            long at = System.currentTimeMillis() + 1500L;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, at, pending);
            }
        } catch (Exception ignored) {
            // penghemat baterai menolak alarm, service tetap jalan selama mungkin
        }
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location == null) return;

        long now = System.currentTimeMillis();
        double lat = location.getLatitude();
        double lng = location.getLongitude();
        double accuracy = location.hasAccuracy() ? location.getAccuracy() : 0.0;
        boolean trusted = accuracy > 0 && accuracy <= 80.0;

        double segmentKm = 0.0;
        if (RideTrackerStore.lastFixAt > 0L) {
            segmentKm = haversine(RideTrackerStore.lastLat, RideTrackerStore.lastLng, lat, lng);
            if (trusted && segmentKm >= 0.0025 && segmentKm <= 0.4) {
                RideTrackerStore.distanceKm += segmentKm;
            }

            double dt = Math.max(1.0, (now - RideTrackerStore.lastFixAt) / 1000.0);
            double raw = location.hasSpeed() && location.getSpeed() >= 0f
                ? location.getSpeed() * 3.6
                : (segmentKm / dt) * 3600.0;
            double safe = Math.min(140.0, Math.max(0.0, raw));
            RideTrackerStore.speedKmh = RideTrackerStore.speedKmh <= 0.0
                ? safe
                : RideTrackerStore.speedKmh * 0.4 + safe * 0.6;
            if (RideTrackerStore.speedKmh > RideTrackerStore.maxSpeedKmh) {
                RideTrackerStore.maxSpeedKmh = RideTrackerStore.speedKmh;
            }
        }

        RideTrackerStore.lastLat = lat;
        RideTrackerStore.lastLng = lng;
        RideTrackerStore.lastAccuracy = accuracy;
        RideTrackerStore.lastFixAt = now;

        int count = RideTrackerStore.pointCount();
        double lastPointKm = 1.0;
        synchronized (RideTrackerStore.LOCK) {
            if (!RideTrackerStore.points.isEmpty()) {
                double[] last = RideTrackerStore.points.get(RideTrackerStore.points.size() - 1);
                lastPointKm = haversine(last[0], last[1], lat, lng);
            }
        }
        if (count == 0 || (trusted && lastPointKm >= 0.0025)) {
            RideTrackerStore.addPoint(lat, lng);
        }

        if (now - lastNotificationAt > 1600L) {
            lastNotificationAt = now;
            updateOngoingNotification();
        }

        if (now - lastSaveAt > 20000L || RideTrackerStore.pointCount() - pointsAtLastSave >= 25) {
            lastSaveAt = now;
            pointsAtLastSave = RideTrackerStore.pointCount();
            RideTrackerStore.save(this);
        }
    }

    @Override
    public void onProviderEnabled(String provider) {
        // GPS dinyalakan lagi di tengah perjalanan: daftarkan ulang listener.
        startLocationUpdates();
    }

    @Override
    public void onProviderDisabled(String provider) {
        updateOngoingNotification();
    }

    @Override
    public void onStatusChanged(String provider, int status, android.os.Bundle extras) {}

    /** Menghentikan perekaman secara sinkron, dipakai juga oleh plugin. */
    public synchronized void finishTracking() {
        boolean hadSession = RideTrackerStore.startedAt > 0L;
        RideTrackerStore.active = false;
        if (RideTrackerStore.endedAt == 0L) {
            RideTrackerStore.endedAt = System.currentTimeMillis();
        }
        RideTrackerStore.speedKmh = 0.0;
        RideTrackerStore.save(this);

        stopWatchdog();
        stopLocationUpdates();
        releaseWakeLock();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);

        if (hadSession && !RideTrackerStore.points.isEmpty()) {
            postFinishedNotification();
        }
        stopSelf();
    }

    private void startAsForeground() {
        Notification notification = buildOngoingNotification();
        try {
            ServiceCompat.startForeground(
                this,
                NOTIF_ONGOING,
                notification,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
                    : 0
            );
        } catch (Exception e) {
            try {
                startForeground(NOTIF_ONGOING, notification);
            } catch (Exception ignored) {
                // izin lokasi/notifikasi dicabut di tengah jalan
            }
        }
    }

    private void startLocationUpdates() {
        if (
            ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_FINE_LOCATION) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return;
        }
        if (locationManager == null) {
            locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        }
        if (locationManager == null) return;

        try {
            locationManager.requestLocationUpdates(
                LocationManager.GPS_PROVIDER,
                1000L,
                0f,
                this,
                Looper.getMainLooper()
            );
            locationRequested = true;
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                    LocationManager.NETWORK_PROVIDER,
                    2000L,
                    0f,
                    this,
                    Looper.getMainLooper()
                );
            }
            Location last = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (last != null && RideTrackerStore.lastFixAt == 0L) {
                onLocationChanged(last);
            }
        } catch (SecurityException | IllegalArgumentException ignored) {
            locationRequested = false;
        }
    }

    /** Meminta satu titik baru; dipakai saat sinyal sempat hilang di tengah jalan. */
    private void requestFreshFix() {
        if (locationManager == null) {
            locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        }
        if (locationManager == null) return;
        try {
            locationManager.requestSingleUpdate(
                LocationManager.GPS_PROVIDER,
                this,
                Looper.getMainLooper()
            );
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestSingleUpdate(
                    LocationManager.NETWORK_PROVIDER,
                    this,
                    Looper.getMainLooper()
                );
            }
        } catch (SecurityException | IllegalArgumentException ignored) {
            // GPS sedang tidak tersedia
        }
    }

    private void startWatchdog() {
        watchdogHandler.removeCallbacks(watchdog);
        watchdogHandler.postDelayed(watchdog, 20000L);
    }

    private void stopWatchdog() {
        watchdogHandler.removeCallbacks(watchdog);
    }

    private void stopLocationUpdates() {
        locationRequested = false;
        if (locationManager == null) return;
        try {
            locationManager.removeUpdates(this);
        } catch (Exception ignored) {
            // sudah lepas
        }
    }

    private void acquireWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) return;
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (pm == null) return;
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MontorCheck::ride");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(12 * 60 * 60 * 1000L);
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        wakeLock = null;
    }

    private void updateOngoingNotification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        try {
            manager.notify(NOTIF_ONGOING, buildOngoingNotification());
        } catch (Exception ignored) {
            // POST_NOTIFICATIONS ditolak
        }
    }

    private Notification buildOngoingNotification() {
        long now = System.currentTimeMillis();
        long started = RideTrackerStore.startedAt > 0L ? RideTrackerStore.startedAt : now;
        double speed = now - RideTrackerStore.lastFixAt > 6000L ? 0.0 : RideTrackerStore.speedKmh;
        String motor = RideTrackerStore.motorName == null || RideTrackerStore.motorName.isEmpty()
            ? "MontorCheck"
            : RideTrackerStore.motorName;

        String title = km(RideTrackerStore.distanceKm) + " km - " + Math.round(speed) + " km/j";

        RemoteViews big = new RemoteViews(getPackageName(), R.layout.notification_ride);
        big.setTextViewText(R.id.ride_label, motor);
        big.setTextViewText(R.id.ride_distance, km(RideTrackerStore.distanceKm));
        big.setTextViewText(R.id.ride_speed, String.valueOf(Math.round(speed)));
        big.setTextViewText(
            R.id.ride_max,
            "maks " + Math.round(RideTrackerStore.maxSpeedKmh) + " km/j"
        );
        // Chronometer butuh basis SystemClock.elapsedRealtime(), bukan wall clock.
        long elapsed = Math.max(0L, now - started);
        big.setChronometer(R.id.ride_chrono, SystemClock.elapsedRealtime() - elapsed, null, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            big.setViewVisibility(R.id.ride_chrono, android.view.View.VISIBLE);
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle(title)
            .setContentText(motor + " - merekam perjalanan")
            .setSubText("GPS aktif")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setWhen(started)
            .setUsesChronometer(true)
            .setShowWhen(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openAppIntent())
            .setCustomBigContentView(big)
            .addAction(0, "Selesai", stopRideIntent());

        return builder.build();
    }

    /** Pop-up singkat saat perjalanan baru dimulai. */
    private void postStartAlert() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        String motor = RideTrackerStore.motorName == null || RideTrackerStore.motorName.isEmpty()
            ? "MontorCheck"
            : RideTrackerStore.motorName;

        // Tampilan besar bergaya aplikasi navigasi: km, kecepatan, durasi.
        RemoteViews big = new RemoteViews(getPackageName(), R.layout.notification_ride);
        big.setTextViewText(R.id.ride_label, "Perjalanan dimulai");
        big.setTextViewText(R.id.ride_distance, km(0.0));
        big.setTextViewText(R.id.ride_speed, "0");
        big.setTextViewText(R.id.ride_max, motor);
        big.setChronometer(R.id.ride_chrono, SystemClock.elapsedRealtime(), null, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            big.setViewVisibility(R.id.ride_chrono, android.view.View.VISIBLE);
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_START)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle("Perjalanan dimulai")
            .setContentText("GPS merekam di latar belakang - " + motor)
            .setSubText("MontorCheck")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setTimeoutAfter(10000L)
            .setCustomBigContentView(big)
            .setContentIntent(openAppIntent())
            .addAction(0, "Selesai", stopRideIntent());
        try {
            manager.notify(NOTIF_ALERT, builder.build());
        } catch (Exception ignored) {
            // notifikasi diblokir
        }
    }

    private void postFinishedNotification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        long durationSec = Math.max(
            0L,
            (RideTrackerStore.endedAt - RideTrackerStore.startedAt) / 1000L
        );
        double avg = durationSec > 0
            ? (RideTrackerStore.distanceKm / durationSec) * 3600.0
            : 0.0;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ALERT)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle("Perjalanan selesai - " + km(RideTrackerStore.distanceKm) + " km")
            .setContentText(clock(durationSec) + " - rata-rata " + Math.round(avg) + " km/j")
            .setSubText(RideTrackerStore.motorName)
            .setStyle(
                new NotificationCompat.BigTextStyle().bigText(
                    clock(durationSec) +
                    " - rata-rata " + Math.round(avg) + " km/j. Buka MontorCheck untuk menyimpan ke riwayat."
                )
            )
            .setAutoCancel(true)
            .setShowWhen(false)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(openAppIntent());
        try {
            manager.notify(NOTIF_DONE, builder.build());
        } catch (Exception ignored) {
            // notifikasi diblokir
        }
    }

    private PendingIntent openAppIntent() {
        Intent intent = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            this,
            11,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private PendingIntent stopRideIntent() {
        Intent intent = new Intent(this, RideTrackingService.class).setAction(ACTION_STOP);
        return PendingIntent.getService(
            this,
            12,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Perekaman perjalanan",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Menampilkan jarak dan kecepatan saat GPS merekam perjalanan.");
        channel.setShowBadge(false);
        channel.enableVibration(false);
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);

        NotificationChannel alerts = new NotificationChannel(
            CHANNEL_ALERT,
            "Perjalanan dimulai dan selesai",
            NotificationManager.IMPORTANCE_HIGH
        );
        alerts.setDescription("Muncul sebentar saat perjalanan mulai direkam atau selesai.");
        alerts.setShowBadge(false);
        manager.createNotificationChannel(alerts);

        // Pop-up pembuka butuh kanal sendiri: IMPORTANCE_HIGH + suara, karena
        // kanal yang dibisukan (silent) tidak pernah tampil sebagai banner.
        NotificationChannel start = new NotificationChannel(
            CHANNEL_START,
            "Mulai merekam perjalanan",
            NotificationManager.IMPORTANCE_HIGH
        );
        start.setDescription("Pop-up singkat saat perjalanan baru mulai direkam.");
        start.setShowBadge(false);
        start.enableVibration(true);
        start.setVibrationPattern(new long[] { 0L, 220L, 120L, 220L });
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        start.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, attrs);
        manager.createNotificationChannel(start);
    }

    private static String km(double value) {
        return String.format(Locale.US, "%.2f", value).replace('.', ',');
    }

    private static String clock(long total) {
        long s = Math.max(0L, total);
        long h = s / 3600L;
        long m = (s % 3600L) / 60L;
        long sec = s % 60L;
        if (h > 0) return String.format(Locale.US, "%d:%02d:%02d", h, m, sec);
        return String.format(Locale.US, "%02d:%02d", m, sec);
    }

    private static double haversine(double lat1, double lng1, double lat2, double lng2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(Math.toRadians(lat1)) *
            Math.cos(Math.toRadians(lat2)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
        return 2 * r * Math.asin(Math.min(1.0, Math.sqrt(a)));
    }
}
