package fr.apaz.player;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.Tracks;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.DefaultTimeBar;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.TimeBar;
import androidx.mediarouter.app.MediaRouteButton;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * ApazPlayer Cinema Player Overlay for Android Mobile and Android TV.
 * Matches the desktop ApazPlayer cinema design: soft gradients, #45b8ff accent seekbar,
 * circular Play/Pause, dedicated -10s/+10s with accumulating seek HUD, playback speed,
 * end-time clock, LIVE badge, double-tap seek on touch, and dark-glass track picker.
 */
@androidx.annotation.OptIn(markerClass = androidx.media3.common.util.UnstableApi.class)
final class CinemaPlayerOverlay extends FrameLayout {
    interface Callbacks {
        void onBack();
        void onRetry();
        void onPrevChannel();
        void onNextChannel();
        void onLastChannel();
        void onNextEpisode();
        void onTrackPreference(String type, String language, boolean enabled);
        void onExternalPlayer();
    }

    private static final int COLOR_ACCENT = 0xFF45B8FF;
    private static final int COLOR_ACCENT_SOFT = 0xFF9FE7FF;
    private static final int COLOR_WHITE = 0xFFEDF7FF;
    private static final int COLOR_MUTED = 0xFF9BB4CC;
    private static final int COLOR_PANEL = 0xF0071222;
    private static final int COLOR_PILL = 0xB80B1829;
    private static final int COLOR_PILL_HOVER = 0xE6152A44;
    private static final int COLOR_BORDER = 0xFF2C4A6B;
    private static final int COLOR_DARK_INK = 0xFF071222;
    private static final int COLOR_LIVE_RED = 0xFFFF4D5E;
    private static final float[] SPEEDS = {0.75f, 1.0f, 1.25f, 1.5f, 1.75f, 2.0f};

    private final boolean television;
    private final boolean isLive;
    private final PlayerView playerView;
    private final Callbacks callbacks;
    private final CastBridge castBridge;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final float density;

    private ExoPlayer player;
    private boolean castMode = false;
    private boolean scrubbing = false;
    private boolean showRemaining = true;
    private int accumulatedSeekSec = 0;
    private long lastSeekEventMs = 0;
    private float currentSpeed = 1.0f;

    // Top bar
    private final TextView titleView;
    private final TextView clockView;

    // Seekbar row
    private final LinearLayout seekSection;
    private final DefaultTimeBar timeBar;
    private final TextView elapsedView;
    private final TextView remainingView;

    // Bottom controls
    private final PlayPauseView playPauseBtn;
    private final TextView rwBtn;
    private final TextView ffBtn;
    private final TextView speedBtn;
    private final TextView audioBtn;
    private final TextView subBtn;
    private final TextView resizeBtn;

    // Transient HUDs (attached to parent playerPanel so they remain visible when chrome hides)
    private final FrameLayout hudHost;
    private final TextView seekHudLeft;
    private final TextView seekHudRight;
    private final TextView centerHud;

    // Dark-glass track picker modal
    private final FrameLayout trackModalBackdrop;
    private final LinearLayout trackModalList;
    private final TextView trackModalTitle;

    private final Runnable hideSeekHud = this::fadeOutSeekHud;

    private final Runnable hideCenterHud = this::fadeOutCenterHud;

    private void fadeOutSeekHud() {
        accumulatedSeekSec = 0;
        seekHudLeft.animate().alpha(0f).setDuration(180).withEndAction(() -> seekHudLeft.setVisibility(GONE)).start();
        seekHudRight.animate().alpha(0f).setDuration(180).withEndAction(() -> seekHudRight.setVisibility(GONE)).start();
    }

    private void fadeOutCenterHud() {
        centerHud.animate().alpha(0f).setDuration(180).withEndAction(() -> centerHud.setVisibility(GONE)).start();
    }

    private final Runnable uiTick = new Runnable() {
        @Override public void run() {
            updateTimeline();
            if (getVisibility() == VISIBLE && (player != null || castMode)) {
                handler.postDelayed(this, 500);
            }
        }
    };

    CinemaPlayerOverlay(Context context, PlayerView playerView, FrameLayout hudHost, JSONObject item, boolean television, CastBridge castBridge, Callbacks callbacks) {
        super(context);
        this.television = television;
        this.playerView = playerView;
        this.hudHost = hudHost;
        this.castBridge = castBridge;
        this.callbacks = callbacks;
        this.isLive = "channels".equals(item.optString("kind"));
        this.density = context.getResources().getDisplayMetrics().density;

        setLayoutParams(new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setClickable(false);
        setFocusable(false);

        int padH = dp(television ? 36 : 20);
        int padTop = dp(television ? 26 : 16);
        int padBot = dp(television ? 28 : 16);

        // 1. Top Gradient Scrim + Top Bar
        LinearLayout topBar = new LinearLayout(context);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(padH, padTop, padH, dp(28));
        topBar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xD902060A, 0x8002060A, 0x0002060A}));

        TextView backBtn = makePill("‹ Retour", false, v -> callbacks.onBack());
        topBar.addView(backBtn);

        titleView = new TextView(context);
        titleView.setTextColor(COLOR_WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 20 : 16);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setSingleLine(true);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        titleView.setText(item.optString("name", item.optString("title", "")));
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        titleLp.leftMargin = dp(14);
        titleLp.rightMargin = dp(14);
        topBar.addView(titleView, titleLp);

        clockView = new TextView(context);
        clockView.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 14 : 12);
        clockView.setTypeface(Typeface.DEFAULT_BOLD);
        if (isLive) {
            clockView.setText("● EN DIRECT");
            clockView.setTextColor(COLOR_WHITE);
            clockView.setPadding(dp(12), dp(6), dp(12), dp(6));
            GradientDrawable liveBg = new GradientDrawable();
            liveBg.setColor(0xCC071222);
            liveBg.setCornerRadius(dp(16));
            liveBg.setStroke(dp(1), COLOR_LIVE_RED);
            clockView.setBackground(liveBg);
        } else {
            clockView.setTextColor(COLOR_MUTED);
        }
        topBar.addView(clockView);
        if (!television && castBridge != null && castBridge.isAvailable()) {
            MediaRouteButton castBtn = new MediaRouteButton(context);
            if (castBridge.setupButton(context, castBtn)) {
                LinearLayout.LayoutParams castLp = new LinearLayout.LayoutParams(dp(42), dp(42));
                castLp.leftMargin = dp(10);
                topBar.addView(castBtn, castLp);
            }
        }
        addView(topBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP));

        // 2. Bottom Gradient Scrim + Seekbar + Controls
        LinearLayout bottomContainer = new LinearLayout(context);
        bottomContainer.setOrientation(LinearLayout.VERTICAL);
        bottomContainer.setPadding(padH, dp(36), padH, padBot);
        bottomContainer.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xEB02060A, 0xB302060A, 0x0002060A}));

        // Seekbar section (VOD only)
        seekSection = new LinearLayout(context);
        seekSection.setOrientation(LinearLayout.VERTICAL);
        seekSection.setVisibility(isLive ? GONE : VISIBLE);

        timeBar = new DefaultTimeBar(context, null);
        timeBar.setPlayedColor(COLOR_ACCENT);
        timeBar.setBufferedColor(0x599FE7FF);
        timeBar.setUnplayedColor(0x38FFFFFF);
        timeBar.setScrubberColor(COLOR_WHITE);
        timeBar.setFocusable(television);
        timeBar.addListener(new TimeBar.OnScrubListener() {
            @Override public void onScrubStart(TimeBar tb, long pos) {
                scrubbing = true;
                elapsedView.setText(formatTime(pos));
                keepControlsOpen();
            }
            @Override public void onScrubMove(TimeBar tb, long pos) {
                elapsedView.setText(formatTime(pos));
                long dur = castMode && castBridge != null ? castBridge.getDuration() : (player != null ? player.getDuration() : 0);
                updateRemainingText(pos, dur);
            }
            @Override public void onScrubStop(TimeBar tb, long pos, boolean canceled) {
                scrubbing = false;
                if (!canceled) {
                    if (castMode && castBridge != null) castBridge.seekTo(pos);
                    else if (player != null) player.seekTo(pos);
                }
                resetHideTimer();
            }
        });
        seekSection.addView(timeBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(28)));

        LinearLayout timeRow = new LinearLayout(context);
        timeRow.setOrientation(LinearLayout.HORIZONTAL);
        elapsedView = new TextView(context);
        elapsedView.setTextColor(COLOR_WHITE);
        elapsedView.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 14 : 12);
        elapsedView.setTypeface(Typeface.DEFAULT_BOLD);
        elapsedView.setText("00:00");
        timeRow.addView(elapsedView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        remainingView = new TextView(context);
        remainingView.setTextColor(COLOR_MUTED);
        remainingView.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 14 : 12);
        remainingView.setGravity(Gravity.END);
        remainingView.setText("-00:00");
        remainingView.setOnClickListener(v -> {
            showRemaining = !showRemaining;
            updateTimeline();
            resetHideTimer();
        });
        timeRow.addView(remainingView);

        LinearLayout.LayoutParams timeRowLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        timeRowLp.bottomMargin = dp(10);
        seekSection.addView(timeRow, timeRowLp);
        bottomContainer.addView(seekSection);

        // Main Control Row
        LinearLayout ctrlRow = new LinearLayout(context);
        ctrlRow.setOrientation(LinearLayout.HORIZONTAL);
        ctrlRow.setGravity(Gravity.CENTER_VERTICAL);

        playPauseBtn = new PlayPauseView(context);
        int ppSize = dp(television ? 52 : 46);
        LinearLayout.LayoutParams ppLp = new LinearLayout.LayoutParams(ppSize, ppSize);
        ppLp.rightMargin = dp(10);
        playPauseBtn.setOnClickListener(v -> togglePlayPause());
        ctrlRow.addView(playPauseBtn, ppLp);

        rwBtn = makePill("« 10s", false, v -> seekRelative(-10));
        rwBtn.setOnLongClickListener(v -> { seekRelative(-30); return true; });
        ffBtn = makePill("10s »", false, v -> seekRelative(10));
        ffBtn.setOnLongClickListener(v -> { seekRelative(30); return true; });
        if (!isLive) {
            ctrlRow.addView(rwBtn, pillMargin());
            ctrlRow.addView(ffBtn, pillMargin());
        }

        // Scrollable right-side action pills
        HorizontalScrollView actionsScroll = new HorizontalScrollView(context);
        actionsScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout actionsRow = new LinearLayout(context);
        actionsRow.setOrientation(LinearLayout.HORIZONTAL);
        actionsRow.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);

        speedBtn = makePill("1x", false, v -> cycleSpeed(false));
        speedBtn.setOnLongClickListener(v -> { cycleSpeed(true); return true; });
        if (!isLive) actionsRow.addView(speedBtn, pillMargin());

        audioBtn = makePill("Audio", false, v -> openTrackPicker(C.TRACK_TYPE_AUDIO));
        actionsRow.addView(audioBtn, pillMargin());

        subBtn = makePill("Sous-titres", false, v -> openTrackPicker(C.TRACK_TYPE_TEXT));
        actionsRow.addView(subBtn, pillMargin());

        resizeBtn = makePill("Remplir", false, null);
        resizeBtn.setOnClickListener(v -> {
            boolean zoom = playerView.getResizeMode() != AspectRatioFrameLayout.RESIZE_MODE_ZOOM;
            playerView.setResizeMode(zoom ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : AspectRatioFrameLayout.RESIZE_MODE_FIT);
            resizeBtn.setText(zoom ? "Ajuster" : "Remplir");
            showCenterMessage(zoom ? "Remplir" : "Ajuster");
            resetHideTimer();
        });
        actionsRow.addView(resizeBtn, pillMargin());

        if (item.optJSONObject("prevChannel") != null)
            actionsRow.addView(makePill("‹ Chaîne", false, v -> callbacks.onPrevChannel()), pillMargin());
        if (item.optJSONObject("nextChannel") != null)
            actionsRow.addView(makePill("Chaîne ›", false, v -> callbacks.onNextChannel()), pillMargin());
        if (item.optJSONObject("lastChannel") != null)
            actionsRow.addView(makePill("↺ Préc.", false, v -> callbacks.onLastChannel()), pillMargin());
        if (item.optJSONObject("nextEpisode") != null)
            actionsRow.addView(makePill("Suivant ›", true, v -> callbacks.onNextEpisode()), pillMargin());

        if (!television) {
            actionsRow.addView(makePill("Externe", false, v -> callbacks.onExternalPlayer()), pillMargin());
        }
        actionsRow.addView(makePill("↻", false, v -> callbacks.onRetry()), pillMargin());

        actionsScroll.addView(actionsRow);
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        scrollLp.leftMargin = dp(8);
        ctrlRow.addView(actionsScroll, scrollLp);

        bottomContainer.addView(ctrlRow);
        addView(bottomContainer, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        // 3. Transient HUDs on hudHost (so they display even when controls are hidden)
        seekHudLeft = makeHudPill();
        FrameLayout.LayoutParams leftHudLp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_VERTICAL | Gravity.START);
        leftHudLp.leftMargin = dp(television ? 96 : 40);
        hudHost.addView(seekHudLeft, leftHudLp);

        seekHudRight = makeHudPill();
        FrameLayout.LayoutParams rightHudLp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_VERTICAL | Gravity.END);
        rightHudLp.rightMargin = dp(television ? 96 : 40);
        hudHost.addView(seekHudRight, rightHudLp);

        centerHud = makeHudPill();
        hudHost.addView(centerHud, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

        // 4. Dark-glass Track Picker Modal
        trackModalBackdrop = new FrameLayout(context);
        trackModalBackdrop.setBackgroundColor(0x9902060A);
        trackModalBackdrop.setVisibility(GONE);
        trackModalBackdrop.setClickable(true);
        trackModalBackdrop.setOnClickListener(v -> closeTrackPicker());

        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(20), dp(18), dp(20), dp(16));
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(COLOR_PANEL);
        cardBg.setCornerRadius(dp(16));
        cardBg.setStroke(dp(1), COLOR_BORDER);
        card.setBackground(cardBg);
        card.setClickable(true);

        trackModalTitle = new TextView(context);
        trackModalTitle.setTextColor(COLOR_ACCENT_SOFT);
        trackModalTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 18 : 16);
        trackModalTitle.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams mtLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mtLp.bottomMargin = dp(12);
        card.addView(trackModalTitle, mtLp);

        ScrollView listScroll = new ScrollView(context);
        trackModalList = new LinearLayout(context);
        trackModalList.setOrientation(LinearLayout.VERTICAL);
        listScroll.addView(trackModalList);
        LinearLayout.LayoutParams lsLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        card.addView(listScroll, lsLp);

        TextView closeBtn = makePill("Fermer", false, v -> closeTrackPicker());
        LinearLayout.LayoutParams cbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cbLp.gravity = Gravity.END;
        cbLp.topMargin = dp(12);
        card.addView(closeBtn, cbLp);

        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(dp(television ? 420 : 320), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        cardLp.topMargin = dp(24);
        cardLp.bottomMargin = dp(24);
        trackModalBackdrop.addView(card, cardLp);
        hudHost.addView(trackModalBackdrop, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 5. Touch gesture handler (single tap toggles controls, double tap left/right seeks ±10s)
        if (!television) {
            GestureDetector detector = new GestureDetector(context, new GestureDetector.SimpleOnGestureListener() {
                @Override public boolean onSingleTapConfirmed(MotionEvent e) {
                    if (isTrackPickerOpen()) {
                        closeTrackPicker();
                        return true;
                    }
                    if (playerView.isControllerFullyVisible()) playerView.hideController();
                    else playerView.showController();
                    return true;
                }
                @Override public boolean onDoubleTap(MotionEvent e) {
                    if (isLive || isTrackPickerOpen()) return false;
                    float w = Math.max(1f, playerView.getWidth());
                    if (e.getX() < w * 0.36f) {
                        seekRelative(-10);
                        return true;
                    } else if (e.getX() > w * 0.64f) {
                        seekRelative(10);
                        return true;
                    } else {
                        togglePlayPause();
                        return true;
                    }
                }
            });
            playerView.setOnTouchListener((v, ev) -> {
                detector.onTouchEvent(ev);
                return true;
            });
        }
    }

    void setCastMode(boolean casting, String deviceName) {
        this.castMode = casting;
        if (casting) {
            playerView.showController();
            keepControlsOpen();
            if (castBridge != null) playPauseBtn.setPlaying(castBridge.isPlaying());
            if (deviceName != null && !deviceName.isEmpty()) {
                showCenterMessage("Cast · " + deviceName);
            }
            handler.removeCallbacks(uiTick);
            handler.postDelayed(uiTick, 500);
        } else {
            resetHideTimer();
        }
    }

    void onCastPlaybackChanged(boolean playing) {
        if (!castMode) return;
        playPauseBtn.setPlaying(playing);
        updateTimeline();
    }

    void bindPlayer(ExoPlayer exo, String title) {
        this.player = exo;
        if (title != null && !title.isEmpty()) titleView.setText(title);
        if (exo != null) {
            playPauseBtn.setPlaying(exo.isPlaying());
            exo.addListener(new Player.Listener() {
                @Override public void onIsPlayingChanged(boolean isPlaying) {
                    playPauseBtn.setPlaying(isPlaying);
                    if (!isPlaying && !isLive) keepControlsOpen();
                    else resetHideTimer();
                }
                @Override public void onPlaybackStateChanged(int state) {
                    updateTimeline();
                }
            });
            updateTimeline();
        }
    }

    void onControllerVisibilityChanged(int visibility) {
        setVisibility(visibility);
        handler.removeCallbacks(uiTick);
        if (visibility == VISIBLE) {
            updateTimeline();
            handler.postDelayed(uiTick, 500);
            if (television && !isTrackPickerOpen()) {
                playPauseBtn.requestFocus();
            }
        }
    }

    boolean isTrackPickerOpen() {
        return trackModalBackdrop.getVisibility() == VISIBLE;
    }

    void closeTrackPicker() {
        trackModalBackdrop.setVisibility(GONE);
        resetHideTimer();
        if (television && getVisibility() == VISIBLE) audioBtn.requestFocus();
    }

    boolean handleTvKey(KeyEvent event) {
        int code = event.getKeyCode();
        boolean down = event.getAction() == KeyEvent.ACTION_DOWN;
        if (isTrackPickerOpen()) {
            if (code == KeyEvent.KEYCODE_BACK && down) {
                closeTrackPicker();
                return true;
            }
            return false;
        }
        if (!down) return false;

        if (code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || code == KeyEvent.KEYCODE_SPACE) {
            togglePlayPause();
            return true;
        }
        if (code == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) {
            seekRelative(10);
            return true;
        }
        if (code == KeyEvent.KEYCODE_MEDIA_REWIND) {
            seekRelative(-10);
            return true;
        }
        if (getVisibility() != VISIBLE) {
            if (!isLive && code == KeyEvent.KEYCODE_DPAD_RIGHT) {
                seekRelative(10);
                return true;
            }
            if (!isLive && code == KeyEvent.KEYCODE_DPAD_LEFT) {
                seekRelative(-10);
                return true;
            }
            if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER
                    || code == KeyEvent.KEYCODE_DPAD_UP || code == KeyEvent.KEYCODE_DPAD_DOWN) {
                playerView.showController();
                playPauseBtn.requestFocus();
                return true;
            }
        } else {
            resetHideTimer();
        }
        return false;
    }

    void release() {
        handler.removeCallbacksAndMessages(null);
        player = null;
    }

    private void togglePlayPause() {
        if (castMode && castBridge != null) {
            castBridge.togglePlayPause();
            boolean nowPlaying = !castBridge.isPlaying();
            playPauseBtn.setPlaying(nowPlaying);
            showCenterMessage(nowPlaying ? "▶  Lecture TV" : "⏸  Pause TV");
            return;
        }
        if (player == null) return;
        if (player.isPlaying()) {
            player.pause();
            showCenterMessage("⏸  Pause");
            keepControlsOpen();
        } else {
            if (player.getPlaybackState() == Player.STATE_ENDED) player.seekTo(0);
            player.play();
            showCenterMessage("▶  Lecture");
            resetHideTimer();
        }
        playPauseBtn.setPlaying(player.isPlaying());
    }

    private void seekRelative(int deltaSec) {
        if (isLive) return;
        if (castMode && castBridge != null) {
            long dur = castBridge.getDuration();
            long target = Math.max(0, castBridge.getCurrentPosition() + deltaSec * 1000L);
            if (dur > 0) target = Math.min(dur, target);
            castBridge.seekTo(target);
            updateTimeline();
            showSeekFeedback(deltaSec);
            return;
        }
        if (player == null) return;
        long dur = player.getDuration();
        long target = Math.max(0, player.getCurrentPosition() + deltaSec * 1000L);
        if (dur > 0) target = Math.min(dur, target);
        player.seekTo(target);
        updateTimeline();
        showSeekFeedback(deltaSec);
    }

    private void showSeekFeedback(int deltaSec) {

        long now = System.currentTimeMillis();
        if (now - lastSeekEventMs < 900 && (accumulatedSeekSec * deltaSec > 0)) {
            accumulatedSeekSec += deltaSec;
        } else {
            accumulatedSeekSec = deltaSec;
        }
        lastSeekEventMs = now;

        TextView pill = accumulatedSeekSec >= 0 ? seekHudRight : seekHudLeft;
        TextView other = accumulatedSeekSec >= 0 ? seekHudLeft : seekHudRight;
        other.setVisibility(GONE);
        pill.setText(accumulatedSeekSec >= 0 ? ("+" + accumulatedSeekSec + "s  »") : ("«  " + accumulatedSeekSec + "s"));
        pill.animate().cancel();
        pill.setAlpha(1f);
        pill.setVisibility(VISIBLE);
        handler.removeCallbacks(hideSeekHud);
        handler.postDelayed(hideSeekHud, 850);
    }

    private void cycleSpeed(boolean reset) {
        if (player == null || isLive) return;
        if (reset) {
            currentSpeed = 1.0f;
        } else {
            float next = SPEEDS[0];
            for (int i = 0; i < SPEEDS.length; i++) {
                if (Math.abs(currentSpeed - SPEEDS[i]) < 0.05f) {
                    next = SPEEDS[(i + 1) % SPEEDS.length];
                    break;
                }
            }
            currentSpeed = next;
        }
        player.setPlaybackSpeed(currentSpeed);
        String label = formatSpeed(currentSpeed);
        speedBtn.setText(label);
        showCenterMessage("Vitesse  " + label);
        resetHideTimer();
    }

    private void openTrackPicker(int type) {
        if (player == null) return;
        trackModalList.removeAllViews();
        trackModalTitle.setText(type == C.TRACK_TYPE_AUDIO ? "Piste audio" : "Sous-titres");

        List<String> labels = new ArrayList<>();
        List<TrackSelectionOverride> overrides = new ArrayList<>();
        List<String> languages = new ArrayList<>();
        List<Boolean> selectedFlags = new ArrayList<>();

        boolean textDisabled = type == C.TRACK_TYPE_TEXT && player.getTrackSelectionParameters().disabledTrackTypes.contains(C.TRACK_TYPE_TEXT);
        boolean hasOverride = false;
        for (TrackSelectionOverride ov : player.getTrackSelectionParameters().overrides.values()) {
            if (ov.getType() == type) { hasOverride = true; break; }
        }

        labels.add(type == C.TRACK_TYPE_TEXT ? "Désactivés" : "Automatique");
        overrides.add(null);
        languages.add(type == C.TRACK_TYPE_TEXT ? "off" : "auto");
        selectedFlags.add(type == C.TRACK_TYPE_TEXT ? textDisabled : !hasOverride);

        for (Tracks.Group group : player.getCurrentTracks().getGroups()) {
            if (group.getType() != type) continue;
            for (int i = 0; i < group.length; i++) {
                if (!group.isTrackSupported(i)) continue;
                Format format = group.getTrackFormat(i);
                String lang = format.language == null ? "" : format.language;
                String display = lang.isEmpty() ? "Langue non renseignée" : capitalize(Locale.forLanguageTag(lang).getDisplayLanguage(Locale.getDefault()));
                labels.add(display + (format.label == null ? "" : " · " + format.label));
                overrides.add(new TrackSelectionOverride(group.getMediaTrackGroup(), i));
                languages.add(lang);
                selectedFlags.add(group.isTrackSelected(i) && !(type == C.TRACK_TYPE_TEXT && textDisabled));
            }
        }

        View firstFocus = null;
        for (int i = 0; i < labels.size(); i++) {
            final int idx = i;
            boolean active = selectedFlags.get(i);
            TextView row = makeTrackRow(labels.get(i), active, v -> {
                if (player == null) return;
                TrackSelectionParameters.Builder params = player.getTrackSelectionParameters().buildUpon()
                    .clearOverridesOfType(type)
                    .setTrackTypeDisabled(type, type == C.TRACK_TYPE_TEXT && idx == 0);
                if (overrides.get(idx) != null) params.setOverrideForType(overrides.get(idx));
                else if (type == C.TRACK_TYPE_AUDIO) params.setPreferredAudioLanguage(null);
                player.setTrackSelectionParameters(params.build());
                callbacks.onTrackPreference(type == C.TRACK_TYPE_AUDIO ? "audio" : "sub", languages.get(idx), type == C.TRACK_TYPE_AUDIO || idx > 0);
                closeTrackPicker();
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.bottomMargin = dp(6);
            trackModalList.addView(row, lp);
            if (active || firstFocus == null) firstFocus = row;
        }

        keepControlsOpen();
        trackModalBackdrop.setVisibility(VISIBLE);
        if (firstFocus != null) firstFocus.requestFocus();
    }

    private void updateTimeline() {
        if (isLive) return;
        long dur, pos, buf;
        if (castMode && castBridge != null) {
            dur = Math.max(0, castBridge.getDuration());
            pos = Math.max(0, castBridge.getCurrentPosition());
            buf = dur;
        } else {
            if (player == null) return;
            dur = Math.max(0, player.getDuration());
            pos = Math.max(0, player.getCurrentPosition());
            buf = Math.max(0, player.getBufferedPosition());
        }
        if (!scrubbing) {
            timeBar.setDuration(dur);
            timeBar.setPosition(pos);
            timeBar.setBufferedPosition(buf);
            elapsedView.setText(formatTime(pos));
            updateRemainingText(pos, dur);
        }
        SimpleDateFormat fmt = new SimpleDateFormat("HH:mm", Locale.getDefault());
        String nowStr = fmt.format(new Date());
        if (dur > 0) {
            long remMs = (long) (Math.max(0, dur - pos) / Math.max(0.25f, currentSpeed));
            clockView.setText(nowStr + "  ·  Fin à " + fmt.format(new Date(System.currentTimeMillis() + remMs)));
        } else {
            clockView.setText(nowStr);
        }
    }

    private void updateRemainingText(long pos, long dur) {
        if (dur <= 0) {
            remainingView.setText("--:--");
            return;
        }
        remainingView.setText(showRemaining ? ("-" + formatTime(Math.max(0, dur - pos))) : formatTime(dur));
    }

    private void showCenterMessage(String text) {
        centerHud.setText(text);
        centerHud.animate().cancel();
        centerHud.setAlpha(1f);
        centerHud.setVisibility(VISIBLE);
        handler.removeCallbacks(hideCenterHud);
        handler.postDelayed(hideCenterHud, 750);
    }

    private void keepControlsOpen() {
        playerView.setControllerShowTimeoutMs(0);
    }

    private void resetHideTimer() {
        playerView.setControllerShowTimeoutMs(3000);
    }

    private TextView makePill(String label, boolean accent, OnClickListener onClick) {
        TextView tv = new TextView(getContext());
        tv.setText(label);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 14 : 12.5f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(dp(television ? 16 : 12), dp(television ? 10 : 8), dp(television ? 16 : 12), dp(television ? 10 : 8));
        tv.setMinHeight(dp(television ? 42 : 36));
        tv.setFocusable(true);
        tv.setClickable(true);
        tv.setTextColor(new ColorStateList(
            new int[][]{{android.R.attr.state_focused}, {android.R.attr.state_pressed}, {}},
            new int[]{COLOR_DARK_INK, COLOR_DARK_INK, accent ? COLOR_ACCENT_SOFT : COLOR_WHITE}
        ));
        tv.setBackground(makePillBg(accent));
        if (onClick != null) tv.setOnClickListener(onClick);
        return tv;
    }

    private TextView makeTrackRow(String label, boolean active, OnClickListener onClick) {
        TextView tv = new TextView(getContext());
        tv.setText((active ? "●  " : "○  ") + label);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 15 : 14);
        tv.setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        tv.setPadding(dp(14), dp(11), dp(14), dp(11));
        tv.setFocusable(true);
        tv.setClickable(true);
        tv.setTextColor(new ColorStateList(
            new int[][]{{android.R.attr.state_focused}, {}},
            new int[]{COLOR_DARK_INK, active ? COLOR_ACCENT_SOFT : COLOR_WHITE}
        ));

        StateListDrawable bg = new StateListDrawable();
        GradientDrawable focused = new GradientDrawable();
        focused.setColor(COLOR_ACCENT);
        focused.setCornerRadius(dp(10));
        GradientDrawable normal = new GradientDrawable();
        normal.setColor(active ? COLOR_PILL_HOVER : 0x55101F33);
        normal.setCornerRadius(dp(10));
        if (active) normal.setStroke(dp(1), COLOR_ACCENT);
        bg.addState(new int[]{android.R.attr.state_focused}, focused);
        bg.addState(new int[]{android.R.attr.state_pressed}, focused);
        bg.addState(new int[]{}, normal);
        tv.setBackground(bg);
        tv.setOnClickListener(onClick);
        return tv;
    }

    private TextView makeHudPill() {
        TextView tv = new TextView(getContext());
        tv.setTextColor(COLOR_WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, television ? 18 : 16);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(dp(20), dp(10), dp(20), dp(10));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xE0071222);
        bg.setCornerRadius(dp(24));
        bg.setStroke(dp(1), COLOR_ACCENT);
        tv.setBackground(bg);
        tv.setVisibility(GONE);
        return tv;
    }

    private StateListDrawable makePillBg(boolean accent) {
        StateListDrawable states = new StateListDrawable();
        GradientDrawable focused = new GradientDrawable();
        focused.setColor(COLOR_ACCENT);
        focused.setCornerRadius(dp(20));
        focused.setStroke(dp(2), COLOR_WHITE);

        GradientDrawable normal = new GradientDrawable();
        normal.setColor(accent ? COLOR_PILL_HOVER : COLOR_PILL);
        normal.setCornerRadius(dp(20));
        normal.setStroke(dp(1), accent ? COLOR_ACCENT : COLOR_BORDER);

        states.addState(new int[]{android.R.attr.state_focused}, focused);
        states.addState(new int[]{android.R.attr.state_pressed}, focused);
        states.addState(new int[]{}, normal);
        return states;
    }

    private LinearLayout.LayoutParams pillMargin() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = dp(8);
        return lp;
    }

    private int dp(int value) {
        return Math.round(value * density);
    }

    private static String formatTime(long ms) {
        long sec = Math.max(0, ms / 1000);
        long h = sec / 3600;
        long m = (sec % 3600) / 60;
        long s = sec % 60;
        if (h > 0) return String.format(Locale.US, "%d:%02d:%02d", h, m, s);
        return String.format(Locale.US, "%02d:%02d", m, s);
    }

    private static String formatSpeed(float s) {
        if (Math.abs(s - Math.round(s)) < 0.01f) return Math.round(s) + "x";
        return String.format(Locale.US, "%.2gx", s);
    }

    private static String capitalize(String s) {
        if (s == null || s.isEmpty()) return "";
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    /** Crisp vector circular Play / Pause button in ApazPlayer cyan. */
    private final class PlayPauseView extends View {
        private boolean playing = false;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint iconPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path playPath = new Path();

        PlayPauseView(Context context) {
            super(context);
            setFocusable(true);
            setClickable(true);
            setContentDescription("Lecture / Pause");
            bgPaint.setColor(COLOR_ACCENT);
            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeWidth(dp(2));
            ringPaint.setColor(COLOR_WHITE);
            iconPaint.setColor(COLOR_DARK_INK);
            iconPaint.setStyle(Paint.Style.FILL);
        }

        void setPlaying(boolean isPlaying) {
            if (this.playing != isPlaying) {
                this.playing = isPlaying;
                invalidate();
            }
        }

        @Override protected void onFocusChanged(boolean gainFocus, int direction, android.graphics.Rect previouslyFocusedRect) {
            super.onFocusChanged(gainFocus, direction, previouslyFocusedRect);
            invalidate();
        }

        @Override protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(cx, cy) - dp(2);
            bgPaint.setColor(isFocused() || isPressed() ? COLOR_ACCENT_SOFT : COLOR_ACCENT);
            canvas.drawCircle(cx, cy, r, bgPaint);
            if (isFocused()) canvas.drawCircle(cx, cy, r, ringPaint);

            float sz = r * 0.42f;
            if (playing) {
                float bw = sz * 0.45f;
                float gap = sz * 0.32f;
                canvas.drawRoundRect(cx - gap - bw, cy - sz, cx - gap, cy + sz, dp(2), dp(2), iconPaint);
                canvas.drawRoundRect(cx + gap, cy - sz, cx + gap + bw, cy + sz, dp(2), dp(2), iconPaint);
            } else {
                playPath.reset();
                playPath.moveTo(cx - sz * 0.65f + dp(2), cy - sz);
                playPath.lineTo(cx + sz * 1.05f + dp(2), cy);
                playPath.lineTo(cx - sz * 0.65f + dp(2), cy + sz);
                playPath.close();
                canvas.drawPath(playPath, iconPaint);
            }
        }
    }
}
