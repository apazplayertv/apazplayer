package fr.apaz.player;

import android.util.Base64;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;

/**
 * Mini-relais HTTP local actif uniquement pendant une session Google Cast.
 * Ajoute les en-têtes CORS requis par Chromecast, conserve le User-Agent et l'IP du téléphone,
 * suit les redirections et réécrit les playlists HLS (.m3u8) à la volée.
 */
final class LocalCastRelay {
    private static final String USER_AGENT = "ApazPlayer/1.0.8 Android";
    private static final Pattern URI_ATTR = Pattern.compile("URI=\"([^\"]+)\"");

    private volatile ServerSocket server;
    private volatile boolean running;
    private volatile String token = "";
    private volatile String currentTargetUrl = "";
    private ExecutorService workers;

    synchronized String start(String targetUrl) throws IOException {
        this.currentTargetUrl = targetUrl;
        if (!running || server == null || server.isClosed()) {
            byte[] rnd = new byte[16];
            new SecureRandom().nextBytes(rnd);
            StringBuilder sb = new StringBuilder();
            for (byte b : rnd) sb.append(String.format(Locale.ROOT, "%02x", b & 255));
            this.token = sb.toString();

            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress("0.0.0.0", 0));
            this.server = s;
            this.running = true;
            this.workers = Executors.newCachedThreadPool();

            Thread acceptThread = new Thread(this::acceptLoop, "apaz-cast-relay");
            acceptThread.setDaemon(true);
            acceptThread.start();
        }
        String ip = detectLanIp();
        if (ip == null) throw new IOException("Aucune adresse réseau locale Wi-Fi trouvée.");
        String ext = isHlsUrl(targetUrl) ? ".m3u8" : guessExtension(targetUrl);
        return "http://" + ip + ":" + server.getLocalPort() + "/cast/" + token + "/media" + ext;
    }

    synchronized void stop() {
        running = false;
        currentTargetUrl = "";
        ServerSocket s = server;
        server = null;
        if (s != null) {
            try { s.close(); } catch (Exception ignored) {}
        }
        ExecutorService exec = workers;
        workers = null;
        if (exec != null) {
            exec.shutdownNow();
        }
    }

    static String toCastStreamUrl(String url, boolean live) {
        if (url == null || url.isEmpty()) return url;
        if (live) {
            // Les serveurs Xtream Live servent .ts par défaut ; Chromecast exige HLS (.m3u8).
            String lower = url.toLowerCase(Locale.ROOT);
            int q = lower.indexOf('?');
            String base = q >= 0 ? url.substring(0, q) : url;
            String query = q >= 0 ? url.substring(q) : "";
            if (base.toLowerCase(Locale.ROOT).endsWith(".ts") && base.contains("/live/")) {
                return base.substring(0, base.length() - 3) + ".m3u8" + query;
            }
        }
        return url;
    }

    static boolean isHlsUrl(String url) {
        if (url == null) return false;
        String lower = url.toLowerCase(Locale.ROOT);
        int q = lower.indexOf('?');
        String path = q >= 0 ? lower.substring(0, q) : lower;
        return path.endsWith(".m3u8") || lower.contains("output=m3u8") || lower.contains("type=m3u8");
    }

    static String guessMimeType(String url, boolean live) {
        if (live || isHlsUrl(url)) return "application/x-mpegurl";
        String lower = url == null ? "" : url.toLowerCase(Locale.ROOT);
        int q = lower.indexOf('?');
        String path = q >= 0 ? lower.substring(0, q) : lower;
        if (path.endsWith(".mpd")) return "application/dash+xml";
        if (path.endsWith(".webm")) return "video/webm";
        if (path.endsWith(".mkv")) return "video/x-matroska";
        if (path.endsWith(".ts")) return "video/mp2t";
        return "video/mp4";
    }

    private static String guessExtension(String url) {
        if (url == null) return ".mp4";
        String lower = url.toLowerCase(Locale.ROOT);
        int q = lower.indexOf('?');
        String path = q >= 0 ? lower.substring(0, q) : lower;
        if (path.endsWith(".mpd")) return ".mpd";
        if (path.endsWith(".webm")) return ".webm";
        if (path.endsWith(".mkv")) return ".mkv";
        if (path.endsWith(".ts")) return ".ts";
        return ".mp4";
    }

    private static String detectLanIp() {
        try {
            String fallback = null;
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface iface = ifaces.nextElement();
                if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) continue;
                String name = iface.getName() == null ? "" : iface.getName().toLowerCase(Locale.ROOT);
                Enumeration<InetAddress> addrs = iface.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && addr.isSiteLocalAddress()) {
                        String host = addr.getHostAddress();
                        if (name.startsWith("wlan") || name.startsWith("eth") || name.startsWith("en")) {
                            return host;
                        }
                        if (fallback == null) fallback = host;
                    }
                }
            }
            return fallback;
        } catch (Exception ignored) {
            return null;
        }
    }

    private void acceptLoop() {
        while (running) {
            ServerSocket s = server;
            if (s == null || s.isClosed()) break;
            try {
                Socket client = s.accept();
                ExecutorService exec = workers;
                if (exec != null && !exec.isShutdown()) {
                    exec.execute(() -> handleClient(client));
                } else {
                    client.close();
                }
            } catch (IOException e) {
                if (!running) break;
            }
        }
    }

    private void handleClient(Socket client) {
        try (Socket sock = client) {
            sock.setSoTimeout(20000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(sock.getInputStream(), StandardCharsets.US_ASCII));
            OutputStream out = new BufferedOutputStream(sock.getOutputStream(), 32768);

            String requestLine = reader.readLine();
            if (requestLine == null || requestLine.isEmpty()) return;
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0].toUpperCase(Locale.ROOT);
            String fullPath = parts[1];

            String rangeHeader = null;
            String line;
            while ((line = reader.readLine()) != null && !line.isEmpty()) {
                int colon = line.indexOf(':');
                if (colon > 0 && line.substring(0, colon).trim().equalsIgnoreCase("Range")) {
                    rangeHeader = line.substring(colon + 1).trim();
                }
            }

            if ("OPTIONS".equals(method)) {
                writeHeaders(out, 204, "No Content", null, 0, null);
                out.flush();
                return;
            }

            if (!"GET".equals(method) && !"HEAD".equals(method)) {
                writeHeaders(out, 405, "Method Not Allowed", "text/plain", 0, null);
                out.flush();
                return;
            }

            String expectedPrefix = "/cast/" + token + "/";
            if (!fullPath.startsWith(expectedPrefix)) {
                writeHeaders(out, 403, "Forbidden", "text/plain", 0, null);
                out.flush();
                return;
            }

            String route = fullPath.substring(expectedPrefix.length());
            String target;
            if (route.startsWith("media")) {
                target = currentTargetUrl;
            } else if (route.startsWith("seg?u=")) {
                String encoded = route.substring("seg?u=".length());
                int amp = encoded.indexOf('&');
                if (amp >= 0) encoded = encoded.substring(0, amp);
                target = new String(Base64.decode(encoded, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING), StandardCharsets.UTF_8);
            } else {
                writeHeaders(out, 404, "Not Found", "text/plain", 0, null);
                out.flush();
                return;
            }

            if (target == null || !(target.startsWith("http://") || target.startsWith("https://"))) {
                writeHeaders(out, 400, "Bad Request", "text/plain", 0, null);
                out.flush();
                return;
            }

            relayUpstream(target, method, rangeHeader, out);
        } catch (Exception ignored) {
        }
    }

    private void relayUpstream(String startUrl, String method, String rangeHeader, OutputStream out) throws IOException {
        String current = startUrl;
        HttpURLConnection conn = null;
        for (int hop = 0; hop < 6; hop++) {
            conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(25000);
            conn.setRequestMethod("HEAD".equals(method) ? "HEAD" : "GET");
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Accept", "*/*");
            if (rangeHeader != null && !rangeHeader.isEmpty()) {
                conn.setRequestProperty("Range", rangeHeader);
            }
            int code = conn.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    writeHeaders(out, 502, "Bad Gateway", "text/plain", 0, null);
                    out.flush();
                    return;
                }
                try {
                    current = new URI(current).resolve(loc).toString();
                } catch (URISyntaxException e) {
                    writeHeaders(out, 502, "Bad Gateway", "text/plain", 0, null);
                    out.flush();
                    return;
                }
                continue;
            }
            break;
        }
        if (conn == null) return;

        try {
            int code = conn.getResponseCode();
            String contentType = conn.getContentType();
            boolean isM3u8 = isHlsUrl(current)
                || (contentType != null && (contentType.toLowerCase(Locale.ROOT).contains("mpegurl")
                || contentType.toLowerCase(Locale.ROOT).contains("m3u")));

            if (code >= 200 && code < 300 && isM3u8 && !"HEAD".equals(method)) {
                byte[] raw = readAllLimited(conn.getInputStream(), 4 * 1024 * 1024);
                String rewritten = rewritePlaylist(new String(raw, StandardCharsets.UTF_8), current);
                byte[] bytes = rewritten.getBytes(StandardCharsets.UTF_8);
                writeHeaders(out, 200, "OK", "application/vnd.apple.mpegurl", bytes.length, null);
                out.write(bytes);
                out.flush();
                return;
            }

            long contentLength = conn.getContentLengthLong();
            String contentRange = conn.getHeaderField("Content-Range");
            String statusText = code == 206 ? "Partial Content" : (code == 200 ? "OK" : "Upstream");
            String mime = (contentType != null && !contentType.isEmpty()) ? contentType : guessMimeType(current, false);
            writeHeaders(out, code, statusText, mime, contentLength, contentRange);
            out.flush();

            if (!"HEAD".equals(method) && code >= 200 && code < 300) {
                try (InputStream in = conn.getInputStream()) {
                    byte[] buf = new byte[32768];
                    int n;
                    while (running && (n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                    }
                    out.flush();
                }
            }
        } finally {
            conn.disconnect();
        }
    }

    private String rewritePlaylist(String text, String baseUrl) {
        StringBuilder sb = new StringBuilder(text.length() + 512);
        String[] lines = text.split("\r?\n");
        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                sb.append('\n');
                continue;
            }
            if (trimmed.startsWith("#")) {
                Matcher m = URI_ATTR.matcher(line);
                if (m.find()) {
                    StringBuffer rep = new StringBuffer();
                    do {
                        String abs = resolveAbsolute(baseUrl, m.group(1));
                        m.appendReplacement(rep, Matcher.quoteReplacement("URI=\"" + segUrl(abs) + "\""));
                    } while (m.find());
                    m.appendTail(rep);
                    sb.append(rep).append('\n');
                } else {
                    sb.append(line).append('\n');
                }
            } else {
                String abs = resolveAbsolute(baseUrl, trimmed);
                sb.append(segUrl(abs)).append('\n');
            }
        }
        return sb.toString();
    }

    private String segUrl(String absUrl) {
        String encoded = Base64.encodeToString(absUrl.getBytes(StandardCharsets.UTF_8),
            Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        return "/cast/" + token + "/seg?u=" + encoded;
    }

    private static String resolveAbsolute(String baseUrl, String relative) {
        try {
            return new URI(baseUrl).resolve(relative).toString();
        } catch (Exception ignored) {
            return relative;
        }
    }

    private static byte[] readAllLimited(InputStream in, int maxBytes) throws IOException {
        try (InputStream src = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = src.read(buf)) != -1) {
                out.write(buf, 0, n);
                if (out.size() > maxBytes) break;
            }
            return out.toByteArray();
        }
    }

    private static void writeHeaders(OutputStream out, int code, String reason, String mime, long contentLength, String contentRange) throws IOException {
        StringBuilder h = new StringBuilder();
        h.append("HTTP/1.1 ").append(code).append(' ').append(reason).append("\r\n");
        h.append("Access-Control-Allow-Origin: *\r\n");
        h.append("Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n");
        h.append("Access-Control-Allow-Headers: Range, Origin, Content-Type\r\n");
        h.append("Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n");
        h.append("Accept-Ranges: bytes\r\n");
        h.append("Cache-Control: no-store\r\n");
        if (mime != null && !mime.isEmpty()) {
            h.append("Content-Type: ").append(mime).append("\r\n");
        }
        if (contentRange != null && !contentRange.isEmpty()) {
            h.append("Content-Range: ").append(contentRange).append("\r\n");
        }
        if (contentLength >= 0) {
            h.append("Content-Length: ").append(contentLength).append("\r\n");
        }
        h.append("Connection: close\r\n\r\n");
        out.write(h.toString().getBytes(StandardCharsets.US_ASCII));
    }
}
