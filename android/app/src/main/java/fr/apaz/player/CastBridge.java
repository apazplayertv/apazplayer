package fr.apaz.player;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.mediarouter.app.MediaRouteButton;
import com.google.android.gms.cast.MediaInfo;
import com.google.android.gms.cast.MediaLoadRequestData;
import com.google.android.gms.cast.MediaMetadata;
import com.google.android.gms.cast.MediaSeekOptions;
import com.google.android.gms.cast.framework.CastButtonFactory;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;
import com.google.android.gms.cast.framework.SessionManager;
import com.google.android.gms.cast.framework.SessionManagerListener;
import com.google.android.gms.cast.framework.media.RemoteMediaClient;
import java.io.IOException;

/**
 * Pont Google Cast isolé : gère le cycle de vie des sessions Chromecast et le relais HTTP local,
 * avec dégradation silencieuse sur les appareils sans Google Play Services ou en tests unitaires.
 */
final class CastBridge {
    interface Listener {
        void onCastConnected(String deviceName);
        void onCastDisconnected();
        void onCastPlaybackChanged(boolean playing);
        void onCastError(String message);
    }

    private CastContext castContext;
    private SessionManager sessionManager;
    private CastSession currentSession;
    private Listener listener;
    private final LocalCastRelay relay = new LocalCastRelay();

    private final RemoteMediaClient.Callback remoteCallback = new RemoteMediaClient.Callback() {
        @Override
        public void onStatusUpdated() {
            RemoteMediaClient client = remoteClient();
            if (listener != null && client != null) {
                listener.onCastPlaybackChanged(client.isPlaying());
            }
        }
    };

    private final SessionManagerListener<CastSession> sessionListener = new SessionManagerListener<CastSession>() {
        @Override public void onSessionStarting(@NonNull CastSession session) {}

        @Override public void onSessionStarted(@NonNull CastSession session, @NonNull String sessionId) {
            attachSession(session);
        }

        @Override public void onSessionStartFailed(@NonNull CastSession session, int error) {
            if (listener != null) listener.onCastError("Impossible de se connecter à la TV (code " + error + ").");
        }

        @Override public void onSessionEnding(@NonNull CastSession session) {}

        @Override public void onSessionEnded(@NonNull CastSession session, int error) {
            detachSession();
        }

        @Override public void onSessionResuming(@NonNull CastSession session, @NonNull String sessionId) {}

        @Override public void onSessionResumed(@NonNull CastSession session, boolean wasSuspended) {
            attachSession(session);
        }

        @Override public void onSessionResumeFailed(@NonNull CastSession session, int error) {
            detachSession();
        }

        @Override public void onSessionSuspended(@NonNull CastSession session, int reason) {}
    };

    void init(Context context, Listener listener) {
        this.listener = listener;
        try {
            castContext = CastContext.getSharedInstance(context);
            sessionManager = castContext.getSessionManager();
            sessionManager.addSessionManagerListener(sessionListener, CastSession.class);
            CastSession existing = sessionManager.getCurrentCastSession();
            if (existing != null && existing.isConnected()) {
                currentSession = existing;
                RemoteMediaClient rmc = existing.getRemoteMediaClient();
                if (rmc != null) rmc.registerCallback(remoteCallback);
            }
        } catch (Throwable ignored) {
            castContext = null;
            sessionManager = null;
        }
    }

    boolean isAvailable() {
        return castContext != null;
    }

    boolean isCasting() {
        return currentSession != null && currentSession.isConnected();
    }

    String getDeviceName() {
        if (currentSession != null && currentSession.getCastDevice() != null) {
            String name = currentSession.getCastDevice().getFriendlyName();
            if (name != null && !name.isEmpty()) return name;
        }
        return "TV";
    }

    boolean setupButton(Context context, MediaRouteButton button) {
        if (castContext == null || button == null) return false;
        try {
            CastButtonFactory.setUpMediaRouteButton(context.getApplicationContext(), button);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    void loadMedia(String streamUrl, String title, boolean live, long positionMs) {
        RemoteMediaClient client = remoteClient();
        if (client == null) return;
        String castSource = LocalCastRelay.toCastStreamUrl(streamUrl, live);
        String finalUrl;
        try {
            finalUrl = relay.start(castSource);
        } catch (IOException e) {
            // Repli direct si l'IP locale n'a pas pu être détectée
            finalUrl = castSource;
        }

        MediaMetadata meta = new MediaMetadata(MediaMetadata.MEDIA_TYPE_MOVIE);
        meta.putString(MediaMetadata.KEY_TITLE, title != null && !title.isEmpty() ? title : "ApazPlayer");

        String mime = LocalCastRelay.guessMimeType(castSource, live);
        MediaInfo info = new MediaInfo.Builder(finalUrl)
            .setStreamType(live ? MediaInfo.STREAM_TYPE_LIVE : MediaInfo.STREAM_TYPE_BUFFERED)
            .setContentType(mime)
            .setMetadata(meta)
            .build();

        MediaLoadRequestData.Builder req = new MediaLoadRequestData.Builder()
            .setMediaInfo(info)
            .setAutoplay(true);
        if (!live && positionMs > 0) {
            req.setCurrentTime(positionMs);
        }
        client.load(req.build());
    }

    void togglePlayPause() {
        RemoteMediaClient client = remoteClient();
        if (client == null) return;
        if (client.isPlaying()) client.pause();
        else client.play();
    }

    void seekTo(long posMs) {
        RemoteMediaClient client = remoteClient();
        if (client == null) return;
        client.seek(new MediaSeekOptions.Builder().setPosition(Math.max(0, posMs)).build());
    }

    boolean isPlaying() {
        RemoteMediaClient client = remoteClient();
        return client != null && client.isPlaying();
    }

    long getCurrentPosition() {
        RemoteMediaClient client = remoteClient();
        return client != null ? Math.max(0, client.getApproximateStreamPosition()) : 0;
    }

    long getDuration() {
        RemoteMediaClient client = remoteClient();
        return client != null ? Math.max(0, client.getStreamDuration()) : 0;
    }

    void stopMedia() {
        RemoteMediaClient client = remoteClient();
        if (client != null) {
            try { client.stop(); } catch (Throwable ignored) {}
        }
        relay.stop();
    }

    void release() {
        relay.stop();
        if (currentSession != null) {
            RemoteMediaClient rmc = currentSession.getRemoteMediaClient();
            if (rmc != null) {
                try { rmc.unregisterCallback(remoteCallback); } catch (Throwable ignored) {}
            }
            currentSession = null;
        }
        if (sessionManager != null) {
            try { sessionManager.removeSessionManagerListener(sessionListener, CastSession.class); } catch (Throwable ignored) {}
        }
    }

    private RemoteMediaClient remoteClient() {
        return isCasting() ? currentSession.getRemoteMediaClient() : null;
    }

    private void attachSession(CastSession session) {
        currentSession = session;
        RemoteMediaClient rmc = session.getRemoteMediaClient();
        if (rmc != null) rmc.registerCallback(remoteCallback);
        if (listener != null) listener.onCastConnected(getDeviceName());
    }

    private void detachSession() {
        if (currentSession != null) {
            RemoteMediaClient rmc = currentSession.getRemoteMediaClient();
            if (rmc != null) {
                try { rmc.unregisterCallback(remoteCallback); } catch (Throwable ignored) {}
            }
            currentSession = null;
        }
        relay.stop();
        if (listener != null) listener.onCastDisconnected();
    }
}
