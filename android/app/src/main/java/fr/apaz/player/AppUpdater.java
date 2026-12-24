package fr.apaz.player;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Vérification et installation directe des mises à jour APK (variante sideload / Android TV). */
final class AppUpdater {
    private static final String LATEST_URL = "https://apazplayer.com/api/latest";

    interface Listener {
        void onState(String state, int progress, String message);
    }

    static boolean canSelfUpdate() {
        return BuildConfig.ALLOW_SELF_UPDATE;
    }

    static boolean isNewer(String candidate, String current) {
        int[] a = parseSemver(candidate);
        int[] b = parseSemver(current);
        if (a == null || b == null) return false;
        for (int i = 0; i < 3; i++) {
            if (a[i] != b[i]) return a[i] > b[i];
        }
        return false;
    }

    private static int[] parseSemver(String raw) {
        if (raw == null) return null;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)\\.(\\d+)\\.(\\d+)").matcher(raw);
        if (!m.find()) return null;
        return new int[]{Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3))};
    }

    private static boolean trustedUpdateUrl(String url) {
        if (url == null) return false;
        return url.startsWith("https://github.com/apazplayertv/")
            || url.startsWith("https://objects.githubusercontent.com/")
            || url.startsWith("https://release-assets.githubusercontent.com/")
            || url.startsWith("https://apazplayer.com/");
    }

    static JSONObject checkLatest(String currentVersion) {
        JSONObject out = new JSONObject();
        try {
            out.put("available", false);
            out.put("currentVersion", currentVersion);
            out.put("canSelfUpdate", canSelfUpdate());
            HttpURLConnection c = (HttpURLConnection) new URL(LATEST_URL).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(10000);
            c.setRequestProperty("Cache-Control", "no-cache");
            c.setRequestProperty("User-Agent", "ApazPlayer/" + currentVersion + " Android");
            try {
                if (c.getResponseCode() != 200) return out;
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                try (InputStream in = c.getInputStream()) {
                    byte[] chunk = new byte[4096];
                    int n;
                    while ((n = in.read(chunk)) != -1) buf.write(chunk, 0, n);
                }
                JSONObject data = new JSONObject(buf.toString("UTF-8"));
                JSONObject androidInfo = data.optJSONObject("android");
                if (androidInfo == null) return out;
                String remoteVer = androidInfo.optString("version", "");
                String apkUrl = androidInfo.optString("apk", "https://apazplayer.com/apk");
                if (!remoteVer.isEmpty() && isNewer(remoteVer, currentVersion) && trustedUpdateUrl(apkUrl)) {
                    out.put("available", true);
                    out.put("version", remoteVer);
                    out.put("url", apkUrl);
                }
            } finally {
                c.disconnect();
            }
        } catch (Exception ignored) {}
        return out;
    }

    static void downloadAndInstall(Activity activity, String apkUrl, Listener listener) {
        if (!canSelfUpdate()) {
            listener.onState("error", 0, "Mise à jour gérée par Google Play.");
            return;
        }
        if (!trustedUpdateUrl(apkUrl)) {
            listener.onState("error", 0, "Lien de mise à jour non autorisé.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            listener.onState("permission", 0, "Autorisez ApazPlayer à installer les mises à jour, puis relancez.");
            activity.runOnUiThread(() -> {
                try {
                    Intent perm = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName()));
                    activity.startActivity(perm);
                } catch (Exception ignored) {}
            });
            return;
        }
        listener.onState("downloading", 0, "Téléchargement de la mise à jour…");
        try {
            File dir = new File(activity.getCacheDir(), "updates");
            if (!dir.exists()) dir.mkdirs();
            File tmp = new File(dir, "apaz-update.apk.tmp");
            File target = new File(dir, "apaz-update.apk");
            String next = apkUrl;
            HttpURLConnection conn = null;
            for (int hop = 0; hop < 8; hop++) {
                conn = (HttpURLConnection) new URL(next).openConnection();
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("Cache-Control", "no-cache");
                int code = conn.getResponseCode();
                if (code >= 300 && code < 400) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    if (loc == null) throw new IOException("Redirection invalide.");
                    next = new URI(next).resolve(loc).toString();
                    if (!next.startsWith("https://")) throw new IOException("Redirection non sécurisée.");
                    continue;
                }
                if (code < 200 || code >= 300) {
                    conn.disconnect();
                    throw new IOException("Téléchargement refusé (HTTP " + code + ").");
                }
                break;
            }
            if (conn == null) throw new IOException("Connexion impossible.");
            try {
                long total = conn.getContentLengthLong();
                long downloaded = 0;
                int lastPct = -1;
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                    byte[] b = new byte[16384];
                    int n;
                    while ((n = in.read(b)) != -1) {
                        out.write(b, 0, n);
                        downloaded += n;
                        if (downloaded > 120L * 1024 * 1024) throw new IOException("Fichier trop volumineux.");
                        if (total > 0) {
                            int pct = (int) Math.min(99, (downloaded * 100L) / total);
                            if (pct != lastPct && (pct - lastPct >= 3 || pct == 99)) {
                                lastPct = pct;
                                listener.onState("downloading", pct, "Téléchargement… " + pct + " %");
                            }
                        }
                    }
                }
            } finally {
                conn.disconnect();
            }
            if (target.exists()) target.delete();
            if (!tmp.renameTo(target)) throw new IOException("Impossible d’enregistrer la mise à jour.");
            listener.onState("ready", 100, "Ouverture de l’installateur…");
            activity.runOnUiThread(() -> {
                try {
                    Uri contentUri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", target);
                    Intent install = new Intent(Intent.ACTION_VIEW);
                    install.setDataAndType(contentUri, "application/vnd.android.package-archive");
                    install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(install);
                } catch (Exception e) {
                    listener.onState("error", 0, "Impossible d’ouvrir l’installateur Android.");
                }
            });
        } catch (Exception e) {
            listener.onState("error", 0, e.getMessage() != null ? e.getMessage() : "Erreur de téléchargement.");
        }
    }
}
