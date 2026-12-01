package hu.kalandpolc.prototype;

import android.content.Context;
import android.util.AtomicFile;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

final class BookCatalogCache {
    private static final int MAX_BYTES = 2 * 1024 * 1024;

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "background-book-catalog.json"));
    }

    private static String base(String repository) {
        return "https://raw.githubusercontent.com/" + repository + "/refs/heads/book-catalog/";
    }

    static synchronized JSObject read(Context context, String repository) {
        try {
            JSONObject envelope = new JSONObject(new String(file(context).readFully(), StandardCharsets.UTF_8));
            if (base(repository).equals(envelope.getString("base"))) {
                return new JSObject().put("base", base(repository)).put("snapshot", envelope.getJSONObject("snapshot"));
            }
        } catch (IOException | JSONException ignored) {
            // The foreground catalogue can still use its own last validated copy.
        }
        return new JSObject();
    }

    static void refresh(Context context, String repository) throws IOException, JSONException {
        long fetchedAt = System.currentTimeMillis();
        HttpURLConnection connection = (HttpURLConnection) new URL(base(repository) + "catalog.json").openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(10_000);
        connection.setReadTimeout(12_000);
        String body;
        try {
            int status = connection.getResponseCode();
            if (status == 404) return; // A repository can have no published books yet.
            if (status != 200) throw new IOException("Unexpected book catalogue response: " + status);
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                long deadline = android.os.SystemClock.elapsedRealtime() + 30_000;
                for (int count; (count = input.read(buffer)) != -1;) {
                    if (count > MAX_BYTES - output.size() || android.os.SystemClock.elapsedRealtime() > deadline) {
                        throw new IOException("Book catalogue exceeded its download limits.");
                    }
                    output.write(buffer, 0, count);
                }
                body = output.toString(StandardCharsets.UTF_8.name());
            }
        } finally {
            connection.disconnect();
        }
        JSONObject catalog = new JSONObject(body);
        if (catalog.optInt("version") != 1 || catalog.optJSONObject("books") == null) return;
        JSONObject snapshot = new JSONObject().put("fetchedAt", fetchedAt).put("catalog", catalog);
        byte[] bytes = new JSONObject().put("base", base(repository)).put("snapshot", snapshot)
            .toString().getBytes(StandardCharsets.UTF_8);
        write(context, bytes);
    }

    private static synchronized void write(Context context, byte[] bytes) throws IOException {
        AtomicFile file = file(context);
        FileOutputStream output = file.startWrite();
        try {
            output.write(bytes);
            file.finishWrite(output);
        } catch (IOException error) {
            file.failWrite(output);
            throw error;
        }
    }
}
