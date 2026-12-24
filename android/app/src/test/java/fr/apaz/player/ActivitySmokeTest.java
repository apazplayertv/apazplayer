package fr.apaz.player;
import android.webkit.WebView;
import android.view.ViewGroup;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=28)
public class ActivitySmokeTest {
    @Test public void videoFillsPanelAndControlsAreOverlaidAndHideable() throws Exception {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            // Ce test isole la présentation : aucune source réseau n'est nécessaire.
            var background=MainActivity.class.getDeclaredField("background");background.setAccessible(true);background.set(activity,true);
            var open=MainActivity.class.getDeclaredMethod("openPlayer",org.json.JSONObject.class);open.setAccessible(true);
            open.invoke(activity,new org.json.JSONObject("{\"source\":\"missing\",\"kind\":\"channels\",\"id\":\"missing\"}"));
            var field=MainActivity.class.getDeclaredField("playerPanel");field.setAccessible(true);
            android.widget.FrameLayout panel=(android.widget.FrameLayout)field.get(activity);
            androidx.media3.ui.PlayerView video=(androidx.media3.ui.PlayerView)panel.getChildAt(0);
            assertEquals(ViewGroup.LayoutParams.MATCH_PARENT,video.getLayoutParams().width);
            assertEquals(ViewGroup.LayoutParams.MATCH_PARENT,video.getLayoutParams().height);
            assertEquals(3000,video.getControllerShowTimeoutMs());
            video.showController();video.hideController();
            org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(1));
            assertEquals(android.view.View.GONE,panel.getChildAt(1).getVisibility());
            int flags=activity.getWindow().getDecorView().getSystemUiVisibility();
            assertTrue((flags&android.view.View.SYSTEM_UI_FLAG_FULLSCREEN)!=0);
            assertTrue((flags&android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION)!=0);
            activity.onBackPressed();
            assertNull(field.get(activity));
            assertEquals(android.view.View.SYSTEM_UI_FLAG_VISIBLE,activity.getWindow().getDecorView().getSystemUiVisibility());
        }
    }
    @Test public void freshInstallStartsPackagedUiWithoutComputer() {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            ViewGroup content=activity.findViewById(android.R.id.content);
            ViewGroup root=(ViewGroup)content.getChildAt(0);
            assertTrue(root.getChildAt(0) instanceof WebView);
            WebView web=(WebView)root.getChildAt(0);
            assertEquals(MainActivity.ORIGIN+"/index.html",web.getUrl());
            try{assertFalse(new org.json.JSONObject(activity.new Bridge().info()).getBoolean("television"));}catch(Exception error){throw new AssertionError(error);}
            assertNotEquals(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE,activity.getRequestedOrientation());
            assertFalse(web.getSettings().getAllowFileAccess());
            assertTrue(web.getSettings().getDomStorageEnabled());
        }
    }
    @Test public void corruptedCatalogueShowsRecoveryActionsAndCanReset() throws Exception {
        android.content.Context ctx=org.robolectric.RuntimeEnvironment.getApplication();
        java.io.File enc=new java.io.File(ctx.getFilesDir(),"catalogue.enc");
        java.nio.file.Files.write(enc.toPath(),"corrupted-encrypted-payload-1234567890".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            ViewGroup content=activity.findViewById(android.R.id.content);
            ViewGroup root=(ViewGroup)content.getChildAt(0);
            assertTrue(root.getChildAt(0) instanceof android.widget.LinearLayout);
            android.widget.LinearLayout card=(android.widget.LinearLayout)root.getChildAt(0);
            android.widget.Button resetButton=null;
            for(int i=0;i<card.getChildCount();i++){
                if(card.getChildAt(i) instanceof android.widget.Button b && b.getText().toString().contains("Réinitialiser")){
                    resetButton=b;
                }
            }
            assertNotNull(resetButton);
            resetButton.performClick();
            assertFalse(enc.exists());
        }finally{
            NativeRepository.resetLocalSources(ctx);
        }
    }
}
