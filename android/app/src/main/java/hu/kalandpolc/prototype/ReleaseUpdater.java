package hu.kalandpolc.prototype;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "ReleaseUpdater", permissions = {
    @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class ReleaseUpdater extends Plugin {
    private static final String APK = "kalandpolc.apk";
    private static final String METADATA = "kalandpolc-android.json";
    private static final long MAX_APK = 128L * 1024 * 1024;
    private static final long MAX_JSON = 1024 * 1024;
    private final AtomicBoolean installing = new AtomicBoolean();

    @PluginMethod
    public void check(PluginCall call) {
        String repository = getContext().getString(R.string.android_update_repository);
        if (repository.isEmpty()) {
            call.resolve(new JSObject().put("status", "disabled"));
            return;
        }

        try {
            Update update = findUpdate(getContext(), repository);
            call.resolve(update == null
                ? new JSObject().put("status", "current")
                : new JSObject().put("status", "available").put("version", update.version));
        } catch (Exception error) {
            call.reject("Unable to check Android releases.", "CHECK_FAILED", error);
        }
    }

    @PluginMethod
    public void backgroundCatalog(PluginCall call) {
        Context context = getContext();
        String repository = context.getString(R.string.android_update_repository);
        call.resolve(repository.isEmpty() ? new JSObject() : BookCatalogCache.read(context, repository));
    }

    @PluginMethod
    public void notificationState(PluginCall call) {
        call.resolve(new JSObject().put("status", ReleaseUpdateWorker.notificationStatus(getContext())));
    }

    @PluginMethod
    public void setNotifications(PluginCall call) {
        Context context = getContext();
        if (context.getString(R.string.android_update_repository).isEmpty()) {
            notificationState(call);
        } else if (!call.getBoolean("enabled", false)) {
            ReleaseUpdateWorker.setEnabled(context, false);
            notificationState(call);
        } else if (getPermissionState("notifications") == PermissionState.GRANTED) {
            finishNotificationRequest(call);
        } else {
            requestPermissionForAlias("notifications", call, "finishNotificationRequest");
        }
    }

    @PermissionCallback
    private void finishNotificationRequest(PluginCall call) {
        Context context = getContext();
        if (ReleaseUpdateWorker.canNotify(context)) {
            ReleaseUpdateWorker.setEnabled(context, true);
            notificationState(call);
        } else {
            call.resolve(new JSObject().put("status", "blocked"));
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        String repository = getContext().getString(R.string.android_update_repository);
        if (repository.isEmpty() || !installing.compareAndSet(false, true)) {
            call.reject("Android update unavailable.", "INSTALL_FAILED");
            return;
        }

        File download = null;
        boolean handedOff = false;
        try {
            PackageManager packages = getContext().getPackageManager();
            if (!packages.canRequestPackageInstalls()) {
                Intent settings = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                getActivity().startActivity(settings);
                call.resolve(new JSObject().put("status", "permission"));
                return;
            }

            Update update = findUpdate(getContext(), repository);
            if (update == null || !update.version.equals(call.getString("version"))) {
                call.resolve(new JSObject().put("status", "changed"));
                return;
            }
            File directory = new File(getContext().getCacheDir(), "release-updates");
            if (!directory.isDirectory() && !directory.mkdirs()) {
                throw new IOException("Unable to create the update directory.");
            }

            // Give each installer request its own file so another request cannot replace it.
            File[] stale = directory.listFiles((file) ->
                file.getName().startsWith("download-")
                    && file.lastModified() < System.currentTimeMillis() - 24 * 60 * 60 * 1000L
            );
            if (stale != null) {
                for (File file : stale) file.delete();
            }
            download = File.createTempFile("download-", ".apk", directory);
            MessageDigest hash = MessageDigest.getInstance("SHA-256");
            try (FileOutputStream stream = new FileOutputStream(download)) {
                if (transfer(update.url, stream, update.length, hash) != update.length
                    || !hex(hash.digest()).equals(update.digest)) {
                    throw new IOException("The update size or SHA-256 digest differs.");
                }
            }

            PackageInfo incoming = packages.getPackageArchiveInfo(
                download.getAbsolutePath(), PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES)
            );
            PackageInfo installed = installedPackage(getContext());
            if (incoming == null || !installed.packageName.equals(incoming.packageName)
                || incoming.getLongVersionCode() != update.code || incoming.getLongVersionCode() <= installed.getLongVersionCode()
                || !update.version.equals(incoming.versionName)
                || !signer(installed).equals(signer(incoming))) {
                throw new IOException("The APK package, version or signer differs.");
            }

            Uri uri = FileProvider.getUriForFile(getContext(), installed.packageName + ".updates", download);
            Intent installer = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(installer);
            handedOff = true;
            call.resolve(new JSObject().put("status", "installer"));
        } catch (Exception error) {
            call.reject("Unable to install the Android update.", "INSTALL_FAILED", error);
        } finally {
            if (!handedOff && download != null) download.delete();
            installing.set(false);
        }
    }

    private static PackageInfo installedPackage(Context context) throws PackageManager.NameNotFoundException {
        return context.getPackageManager().getPackageInfo(
            context.getPackageName(), PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES)
        );
    }

    static Update findUpdate(Context context, String repository) throws Exception {
        JSONObject release;
        try {
            release = json("https://api.github.com/repos/" + repository + "/releases/latest");
        } catch (NoRelease error) {
            return null;
        }
        String tag = release.getString("tag_name");
        if (release.optBoolean("draft") || release.optBoolean("prerelease")
            || !tag.matches("v(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)")) {
            return null;
        }
        String prefix = "https://github.com/" + repository + "/releases/download/" + tag + "/";
        JSONArray assets = release.getJSONArray("assets");
        JSONObject apk = releaseAsset(assets, prefix, APK);
        JSONObject metadata = releaseAsset(assets, prefix, METADATA);
        if (apk == null || metadata == null) return null;
        JSONObject data = json(prefix + METADATA);
        PackageInfo installed = installedPackage(context);
        long code = data.getLong("versionCode");
        long length = data.getLong("byteLength");
        String digest = data.getString("sha256");
        String version = data.getString("versionName");
        if (data.getInt("schema") != 1 || !data.getString("applicationId").equals(installed.packageName)
            || !data.getString("certificateSha256").equals(signer(installed))
            || !data.getString("asset").equals(APK) || !tag.equals("v" + version)
            || data.getInt("minSdk") > android.os.Build.VERSION.SDK_INT
            || code <= installed.getLongVersionCode() || code > 2_100_000_000L
            || length <= 0 || length > MAX_APK || apk.getLong("size") != length
            || !digest.matches("[a-f0-9]{64}")) return null;
        return new Update(prefix + APK, version, code, length, digest);
    }

    private static JSONObject releaseAsset(JSONArray assets, String prefix, String name) throws Exception {
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.getJSONObject(i);
            if (name.equals(asset.optString("name")) && "uploaded".equals(asset.optString("state"))
                && (prefix + name).equals(asset.optString("browser_download_url"))) return asset;
        }
        return null;
    }

    private static JSONObject json(String url) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        transfer(url, bytes, MAX_JSON, null);
        return new JSONObject(bytes.toString(StandardCharsets.UTF_8.name()));
    }

    private static long transfer(String address, OutputStream output, long limit, MessageDigest hash) throws IOException {
        URL url = new URL(address);
        for (int hops = 0; hops < 5; hops++) {
            String host = url.getHost();
            if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null
                || (url.getPort() != -1 && url.getPort() != 443)
                || !("api.github.com".equals(host) || "github.com".equals(host)
                    || "release-assets.githubusercontent.com".equals(host) || "objects.githubusercontent.com".equals(host))) {
                throw new IOException("Unexpected Android update host.");
            }
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10_000);
            connection.setReadTimeout(20_000);
            connection.setRequestProperty("User-Agent", "Kalandpolc Android");
            try {
                int status = connection.getResponseCode();
                if (status >= 300 && status < 400) {
                    String location = connection.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing update redirect.");
                    url = new URL(url, location);
                    continue;
                }
                if (status == 404 && "api.github.com".equals(host)) throw new NoRelease();
                if (status != 200) throw new IOException("Unexpected update response: " + status);
                long total = 0;
                long deadline = android.os.SystemClock.elapsedRealtime() + 180_000;
                try (InputStream input = connection.getInputStream()) {
                    byte[] buffer = new byte[32 * 1024];
                    for (int size; (size = input.read(buffer)) != -1;) {
                        total += size;
                        if (total > limit || android.os.SystemClock.elapsedRealtime() > deadline) {
                            throw new IOException("Android update exceeded its download limits.");
                        }
                        if (hash != null) hash.update(buffer, 0, size);
                        output.write(buffer, 0, size);
                    }
                }
                return total;
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many Android update redirects.");
    }

    private static String signer(PackageInfo info) throws Exception {
        Signature[] certificates = info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners();
        if (certificates == null || certificates.length != 1) throw new IOException("Expected one APK signer.");
        return hex(MessageDigest.getInstance("SHA-256").digest(certificates[0].toByteArray()));
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            text.append(Character.forDigit((value & 0xff) >>> 4, 16));
            text.append(Character.forDigit(value & 0xf, 16));
        }
        return text.toString();
    }

    record Update(String url, String version, long code, long length, String digest) {}
    private static final class NoRelease extends IOException {}
}
