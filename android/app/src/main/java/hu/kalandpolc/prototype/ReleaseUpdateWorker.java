package hu.kalandpolc.prototype;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.IOException;
import java.util.concurrent.TimeUnit;

public final class ReleaseUpdateWorker extends Worker {
    private static final String WORK = "kalandpolc-release-check";
    private static final String CHANNEL = "app-updates";
    private static final int NOTIFICATION_ID = 1;
    private static final String OPT_IN = "notify-updates";
    private static final String LAST_VERSION = "last-notified-version";

    public ReleaseUpdateWorker(@NonNull Context context, @NonNull WorkerParameters parameters) {
        super(context, parameters);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(WORK, Context.MODE_PRIVATE);
    }

    static boolean canNotify(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED
            && manager.areNotificationsEnabled()
            && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static String notificationStatus(Context context) {
        if (context.getString(R.string.android_update_repository).isEmpty()) return "disabled";
        if (!preferences(context).getBoolean(OPT_IN, false)) return "off";
        return canNotify(context) ? "on" : "blocked";
    }

    static synchronized void setEnabled(Context context, boolean enabled) {
        preferences(context).edit().putBoolean(OPT_IN, enabled).apply();
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (enabled) {
            manager.createNotificationChannel(new NotificationChannel(
                CHANNEL, context.getString(R.string.update_notification_channel), NotificationManager.IMPORTANCE_DEFAULT
            ));
        } else {
            manager.cancel(NOTIFICATION_ID);
        }
    }

    static void schedule(Context context) {
        if (context.getString(R.string.android_update_repository).isEmpty()) return;
        PeriodicWorkRequest check = new PeriodicWorkRequest.Builder(ReleaseUpdateWorker.class, 1, TimeUnit.DAYS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, check);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        String repository = context.getString(R.string.android_update_repository);
        if (repository.isEmpty()) return Result.success();

        boolean retry = false;
        if ("on".equals(notificationStatus(context))) {
            try {
                ReleaseUpdater.Update update = ReleaseUpdater.findUpdate(context, repository);
                if (update != null && !isStopped()) notifyUpdate(context, update);
            } catch (IOException error) {
                retry = true;
            } catch (Exception error) {
                // Invalid release metadata may be corrected before the next daily run.
            }
        }
        try {
            if (!isStopped()) BookCatalogCache.refresh(context, repository);
        } catch (IOException error) {
            retry = true;
        } catch (org.json.JSONException error) {
            // Keep the last catalogue if a publication contains malformed JSON.
        }
        return retry && getRunAttemptCount() < 2 ? Result.retry() : Result.success();
    }

    private static synchronized void notifyUpdate(Context context, ReleaseUpdater.Update update) {
        SharedPreferences preferences = preferences(context);
        if (!"on".equals(notificationStatus(context)) || update.code() <= preferences.getLong(LAST_VERSION, 0)) return;

        Intent openApp = new Intent(context, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent open = PendingIntent.getActivity(
            context, 0, openApp, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(context.getString(R.string.update_notification_title))
            .setContentText(context.getString(R.string.update_notification_message, update.version()))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build();
        context.getSystemService(NotificationManager.class).notify(NOTIFICATION_ID, notification);
        preferences.edit().putLong(LAST_VERSION, update.code()).apply();
    }
}
