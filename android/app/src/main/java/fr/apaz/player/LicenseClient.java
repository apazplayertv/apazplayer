package fr.apaz.player;

import android.content.Context;
import android.provider.Settings;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

/** Client de licence natif Android / Android TV (handshake HTTPS, cache 72h, sync playlists). */
final class LicenseClient {
    static final String PANEL_URL = "https://panel.apazplayer.com";
    private final File cacheFile;
    private final String fingerprint;
    private final String platform;
    private final String appVersion;
    private JSONObject cached;
    private volatile int localSourcesCount = -1;
    private volatile int localXtreamCount = -1;
    private volatile int localM3uCount = -1;
    private volatile String liveState = "browsing";
    private volatile String activeSourceType = null;
    private volatile String activePlaylistId = null;
    private volatile String activePlaylistName = null;
    private volatile boolean heartbeatRunning = false;
    private Thread heartbeatThread = null;
    private static final long HEARTBEAT_INTERVAL_MS = 60_000L;

    LicenseClient(Context context, boolean television) {
        this.platform = television ? "android_tv" : "android";
        this.appVersion = resolveAppVersion(context);
        this.cacheFile = new File(context.getFilesDir(), "license_cache.json");
        this.fingerprint = computeFingerprint(context);
        this.cached = readCache();
    }

    private static String resolveAppVersion(Context context) {
        try {
            String v = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName;
            if (v != null && !v.trim().isEmpty()) return v.trim();
        } catch (Exception ignored) {}
        return "0.0.0";
    }

    private static String computeFingerprint(Context context) {
        String raw = "";
        try {
            String aid = Settings.Secure.getString(context.getContentResolver(), Settings.Secure.ANDROID_ID);
            if (aid != null && !aid.trim().isEmpty()) {
                raw = "android:" + aid.trim();
            }
        } catch (Exception ignored) {}
        if (raw.isEmpty()) {
            File seedFile = new File(context.getFilesDir(), "device_seed.txt");
            try {
                if (seedFile.isFile()) {
                    raw = "seed:" + readText(seedFile).trim();
                } else {
                    String s = UUID.randomUUID().toString().replace("-", "");
                    writeText(seedFile, s);
                    raw = "seed:" + s;
                }
            } catch (Exception ignored) {
                raw = "seed:ephemeral";
            }
        }
        try {
            byte[] dig = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : dig) sb.append(String.format(Locale.ROOT, "%02x", b & 255));
            return sb.toString();
        } catch (Exception e) {
            return raw;
        }
    }

    private static String readText(File f) throws IOException {
        try (FileInputStream in = new FileInputStream(f); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }
    }

    private static void writeText(File f, String content) throws IOException {
        File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(content.getBytes(StandardCharsets.UTF_8));
        }
        if (!tmp.renameTo(f)) {
            try (FileOutputStream out = new FileOutputStream(f)) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            }
            tmp.delete();
        }
    }

    private JSONObject readCache() {
        if (!cacheFile.isFile()) return null;
        try {
            return new JSONObject(readText(cacheFile));
        } catch (Exception ignored) {
            return null;
        }
    }

    private JSONObject httpJson(String method, String url, JSONObject body, String bearer) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(12000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("Accept", "application/json");
        conn.setRequestProperty("User-Agent", "ApazPlayer/" + appVersion + " Android");
        if (bearer != null && !bearer.isEmpty()) {
            conn.setRequestProperty("Authorization", "Bearer " + bearer);
        }
        if (body != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }
        }
        try {
            int status = conn.getResponseCode();
            InputStream is = (status >= 200 && status < 300) ? conn.getInputStream() : conn.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (is != null) {
                try (InputStream in = is) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
                }
            }
            String text = out.toString("UTF-8");
            if (status < 200 || status >= 300) {
                throw new IOException("HTTP " + status + ": " + text);
            }
            return new JSONObject(text);
        } finally {
            conn.disconnect();
        }
    }

    private JSONObject evaluate(JSONObject resp, boolean offline) throws JSONException {
        JSONObject cert = resp.optJSONObject("certificate");
        JSONObject payload = cert != null ? cert.optJSONObject("payload") : null;
        if (payload == null) payload = new JSONObject();
        boolean usable = payload.optBoolean("usable", false);
        boolean offlineExpired = false;
        if (offline) {
            String grace = payload.optString("grace_until", "");
            if (!grace.isEmpty()) {
                try {
                    if (Instant.now().isAfter(Instant.parse(grace))) {
                        usable = false;
                        offlineExpired = true;
                    }
                } catch (Exception ignored) {}
            }
        }
        JSONObject out = new JSONObject();
        out.put("configured", true);
        out.put("mac_address", resp.optString("mac_address", payload.optString("mac_address", "")));
        out.put("device_key", resp.optString("device_key", ""));
        out.put("member_code", resp.optString("member_code", ""));
        out.put("member_qr_url", resp.optString("member_qr_url", ""));
        out.put("member_qr_data_url", resp.optString("member_qr_data_url", ""));
        out.put("app_version", appVersion);
        out.put("portal_url", resp.optString("portal_url", PANEL_URL + "/vip"));
        out.put("qr_url", resp.optString("qr_url", ""));
        out.put("qr_data_url", resp.optString("qr_data_url", ""));
        out.put("status", payload.optString("status", "expired"));
        out.put("usable", usable);
        if (!payload.isNull("days_remaining")) out.put("days_remaining", payload.optInt("days_remaining"));
        out.put("trial_ends_at", payload.optString("trial_ends_at", ""));
        out.put("license_expires_at", payload.isNull("license_expires_at") ? JSONObject.NULL : payload.optString("license_expires_at"));
        out.put("playlists_version", payload.optInt("playlists_version", 1));
        out.put("offline", offline);
        out.put("offline_expired", offlineExpired);
        return out;
    }

    synchronized JSONObject refresh() throws JSONException {
        return refresh(null, null);
    }

    synchronized JSONObject refresh(String lang, String reason) throws JSONException {
        JSONObject req = new JSONObject();
        req.put("app_id", "apazplayer");
        req.put("hardware_fingerprint", fingerprint);
        req.put("platform", platform);
        req.put("app_version", appVersion);
        if (lang != null && !lang.trim().isEmpty()) {
            req.put("lang", lang.trim().toLowerCase(Locale.ROOT));
        }
        if ("startup".equals(reason) || "refresh".equals(reason) || "sources".equals(reason)) {
            req.put("reason", reason);
        }
        if (cached != null && !cached.optString("mac_address", "").isEmpty()) {
            req.put("mac_address", cached.optString("mac_address"));
        }
        int total = localSourcesCount;
        int xtream = localXtreamCount;
        int m3u = localM3uCount;
        if (total >= 0) {
            req.put("local_sources_count", total);
            if (xtream >= 0) req.put("local_xtream_count", xtream);
            if (m3u >= 0) req.put("local_m3u_count", m3u);
        }
        try {
            JSONObject resp = httpJson("POST", PANEL_URL + "/api/v1/device/handshake", req, null);
            cached = resp;
            try { writeText(cacheFile, resp.toString()); } catch (Exception ignored) {}
            return evaluate(resp, false);
        } catch (Exception e) {
            if (cached != null) {
                return evaluate(cached, true);
            }
            JSONObject fail = new JSONObject();
            fail.put("configured", true);
            fail.put("status", "offline_unregistered");
            fail.put("usable", false);
            fail.put("offline", true);
            fail.put("error", "Impossible de contacter le serveur d'activation.");
            return fail;
        }
    }

    void setLocalSourceCounts(int total, int xtream, int m3u) {
        this.localSourcesCount = Math.max(0, total);
        this.localXtreamCount = Math.max(0, xtream);
        this.localM3uCount = Math.max(0, m3u);
    }

    void notifySourcesChanged(int total, int xtream, int m3u) {
        setLocalSourceCounts(total, xtream, m3u);
        Thread t = new Thread(() -> {
            try { refresh(null, "sources"); } catch (Exception ignored) {}
        }, "apaz-license-sync");
        t.setDaemon(true);
        t.start();
    }

    synchronized JSONObject status() throws JSONException {
        if (cached != null) return evaluate(cached, false);
        return refresh();
    }

    synchronized JSONArray fetchRemotePlaylists() {
        try {
            if (cached == null || cached.optString("device_token", "").isEmpty()) refresh();
            if (cached == null) return new JSONArray();
            String token = cached.optString("device_token", "");
            if (token.isEmpty()) return new JSONArray();
            JSONObject resp = httpJson("GET", PANEL_URL + "/api/v1/device/playlists", null, token);
            JSONArray list = resp.optJSONArray("playlists");
            return list != null ? list : new JSONArray();
        } catch (Exception ignored) {
            return new JSONArray();
        }
    }

    void setLiveState(String state, String sourceType) {
        setLiveState(state, sourceType, null, null, false);
    }

    void setLiveState(String state, String sourceType, String playlistId, String playlistName, boolean updatePlaylist) {
        String normalizedState = (state != null && !state.trim().isEmpty()) ? state.trim() : "browsing";
        String normalizedSource = (sourceType != null && (sourceType.equals("xtream") || sourceType.equals("m3u") || sourceType.equals("portal")))
                ? sourceType
                : this.activeSourceType;
        String nextPlaylistId = this.activePlaylistId;
        String nextPlaylistName = this.activePlaylistName;
        if (updatePlaylist) {
            normalizedSource = (sourceType != null && (sourceType.equals("xtream") || sourceType.equals("m3u") || sourceType.equals("portal")))
                    ? sourceType
                    : null;
            nextPlaylistId = (playlistId != null && !playlistId.trim().isEmpty())
                    ? playlistId.trim().substring(0, Math.min(playlistId.trim().length(), 64))
                    : null;
            nextPlaylistName = (playlistName != null && !playlistName.trim().isEmpty())
                    ? playlistName.trim().substring(0, Math.min(playlistName.trim().length(), 64))
                    : null;
        }
        boolean changed = !normalizedState.equals(this.liveState)
                || !Objects.equals(normalizedSource, this.activeSourceType)
                || !Objects.equals(nextPlaylistId, this.activePlaylistId)
                || !Objects.equals(nextPlaylistName, this.activePlaylistName);
        this.liveState = normalizedState;
        this.activeSourceType = normalizedSource;
        this.activePlaylistId = nextPlaylistId;
        this.activePlaylistName = nextPlaylistName;
        if (changed && heartbeatRunning) {
            Thread t = new Thread(this::sendHeartbeatOnce, "apaz-heartbeat-now");
            t.setDaemon(true);
            t.start();
        }
    }

    synchronized void startHeartbeatLoop() {
        if (heartbeatRunning) return;
        heartbeatRunning = true;
        heartbeatThread = new Thread(() -> {
            // Short initial delay so startup handshake finishes first
            try { Thread.sleep(4_000L); } catch (InterruptedException e) { return; }
            while (heartbeatRunning) {
                sendHeartbeatOnce();
                try {
                    Thread.sleep(HEARTBEAT_INTERVAL_MS);
                } catch (InterruptedException e) {
                    break;
                }
            }
        }, "apaz-heartbeat");
        heartbeatThread.setDaemon(true);
        heartbeatThread.start();
    }

    synchronized void stopHeartbeatLoop() {
        heartbeatRunning = false;
        if (heartbeatThread != null) {
            heartbeatThread.interrupt();
            heartbeatThread = null;
        }
    }

    private void sendHeartbeatOnce() {
        try {
            JSONObject snap = cached;
            if (snap == null || snap.optString("device_token", "").isEmpty()) {
                return;
            }
            String token = snap.optString("device_token", "");
            if (token.isEmpty()) return;
            JSONObject body = new JSONObject();
            body.put("state", liveState);
            if (activeSourceType != null) {
                body.put("source_type", activeSourceType);
            } else {
                body.put("source_type", JSONObject.NULL);
            }
            if (activePlaylistId != null) {
                body.put("playlist_id", activePlaylistId);
            }
            if (activePlaylistName != null) {
                body.put("playlist_name", activePlaylistName);
            }
            body.put("platform", platform);
            body.put("app_version", appVersion);
            int total = localSourcesCount;
            int xtream = localXtreamCount;
            int m3u = localM3uCount;
            if (total >= 0) {
                body.put("local_sources_count", total);
                if (xtream >= 0) body.put("local_xtream_count", xtream);
                if (m3u >= 0) body.put("local_m3u_count", m3u);
            }
            httpJson("POST", PANEL_URL + "/api/v1/device/heartbeat", body, token);
        } catch (Exception ignored) {
            // Best-effort telemetry: never disturb playback or UI
        }
    }
}
