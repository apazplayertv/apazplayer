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
    @Test public void freshInstallStartsPackagedUiWithoutComputer() {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity activity=controller.get();
            ViewGroup content=activity.findViewById(android.R.id.content);
            ViewGroup root=(ViewGroup)content.getChildAt(0);
            assertTrue(root.getChildAt(0) instanceof WebView);
            WebView web=(WebView)root.getChildAt(0);
            assertEquals(MainActivity.ORIGIN+"/index.html",web.getUrl());
            assertFalse(web.getSettings().getAllowFileAccess());
            assertTrue(web.getSettings().getDomStorageEnabled());
        }
    }
}
