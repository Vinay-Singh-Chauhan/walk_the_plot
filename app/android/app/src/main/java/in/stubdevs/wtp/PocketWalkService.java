package in.stubdevs.wtp;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Runs only while a walk is active. It keeps the processor, the story audio, the motion sensor and,
 * where the walker allowed them, the microphone and location working while the screen is off.
 * It reads and stores nothing itself.
 */
public class PocketWalkService extends Service {

    private static final String CHANNEL_ID = "walk";
    private static final int NOTIFICATION_ID = 1;
    /** Far longer than any walk; a safety net so a forgotten walk cannot drain the battery overnight. */
    private static final long MAX_WALK_MS = 2 * 60 * 60 * 1000L;

    private PowerManager.WakeLock wakeLock;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notification notification = buildNotification();
        try {
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, allowedTypes());
        } catch (RuntimeException error) {
            // Android refuses microphone or location when the app is not in front; the story can still play.
            try {
                ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, playbackType());
            } catch (RuntimeException refused) {
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        holdProcessor();
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
        super.onDestroy();
    }

    private void holdProcessor() {
        if (wakeLock == null) {
            PowerManager power = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "WalkThePlot:walk");
            wakeLock.setReferenceCounted(false);
        }
        wakeLock.acquire(MAX_WALK_MS);
    }

    private int playbackType() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0;
    }

    /** Only what the walker allowed: Android 14 rejects a type whose permission is missing. */
    private int allowedTypes() {
        int types = playbackType();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && isGranted(Manifest.permission.ACCESS_COARSE_LOCATION)) {
            types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && isGranted(Manifest.permission.RECORD_AUDIO)) {
            types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        }
        return types;
    }

    private boolean isGranted(String permission) {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED;
    }

    private Notification buildNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                getString(R.string.walk_channel),
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openWalk = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_walk)
            .setColor(ContextCompat.getColor(this, R.color.ic_launcher_background))
            .setContentTitle(getString(R.string.walk_notification_title))
            .setContentText(getString(R.string.walk_notification_text))
            .setContentIntent(openWalk)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOngoing(true)
            .setSilent(true)
            .build();
    }
}
