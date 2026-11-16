package fr.apaz.player;

import android.content.pm.ActivityInfo;
import android.view.KeyEvent;
import android.widget.FrameLayout;
import android.webkit.WebView;
import androidx.media3.ui.PlayerView;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=28,qualifiers="television")
public class TelevisionTest {
    private static Object field(MainActivity activity,String name)throws Exception{var field=MainActivity.class.getDeclaredField(name);field.setAccessible(true);return field.get(activity);}
    @Test public void tvStartsLandscapeAndRemoteSelectDoesNotRepeat()throws Exception {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            assertEquals(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE,activity.getRequestedOrientation());
            assertTrue(new JSONObject(activity.new Bridge().info()).getBoolean("television"));
            WebView web=(WebView)field(activity,"web");
            assertTrue(activity.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,KeyEvent.KEYCODE_DPAD_RIGHT)));
            Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
            assertTrue(Shadows.shadowOf(web).getLastEvaluatedJavascript().contains("ArrowRight"));
            activity.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,KeyEvent.KEYCODE_DPAD_CENTER));
            Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
            assertTrue(Shadows.shadowOf(web).getLastEvaluatedJavascript().contains("Enter"));
            String before=Shadows.shadowOf(web).getLastEvaluatedJavascript();
            activity.dispatchKeyEvent(new KeyEvent(0,1,KeyEvent.ACTION_DOWN,KeyEvent.KEYCODE_DPAD_CENTER,2));
            Shadows.shadowOf(android.os.Looper.getMainLooper()).idle();
            assertEquals(before,Shadows.shadowOf(web).getLastEvaluatedJavascript());
        }
    }
    @Test public void tvBackHidesPlayerControlsThenReturnsToCatalogue()throws Exception {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            var background=MainActivity.class.getDeclaredField("background");background.setAccessible(true);background.set(activity,true);
            var open=MainActivity.class.getDeclaredMethod("openPlayer",JSONObject.class);open.setAccessible(true);
            open.invoke(activity,new JSONObject("{\"source\":\"test\",\"kind\":\"channels\",\"id\":\"test\"}"));
            FrameLayout panel=(FrameLayout)field(activity,"playerPanel");PlayerView video=(PlayerView)panel.getChildAt(0);
            assertEquals(android.view.View.INVISIBLE,((WebView)field(activity,"web")).getVisibility());
            video.showController();assertTrue(video.isControllerFullyVisible());
            activity.onBackPressed();assertNotNull(field(activity,"playerPanel"));assertFalse(video.isControllerFullyVisible());
            activity.onBackPressed();assertNull(field(activity,"playerPanel"));
            assertEquals(android.view.View.VISIBLE,((WebView)field(activity,"web")).getVisibility());
        }
    }
    @Test public void tvApplicationDeclaresLauncherBanner()throws Exception {
        // L’accueil Android TV doit disposer d’une bannière de lancement.
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            var info=activity.getPackageManager().getApplicationInfo(activity.getPackageName(),0);
            assertNotEquals(0,info.banner);
        }
    }
}
