package fr.apaz.player;

import android.app.*;
import android.os.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.media.AudioManager;
import androidx.media3.common.*;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.*;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

@androidx.annotation.OptIn(markerClass=androidx.media3.common.util.UnstableApi.class)
public final class MainActivity extends Activity {
    static final String ORIGIN="https://appassets.androidplatform.net";
    private WebView web;
    private FrameLayout root;
    private NativeRepository repository;
    private final ExecutorService io=Executors.newFixedThreadPool(3);
    private final Handler main=new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    private LinearLayout playerPanel;
    private PlayerView playerView;
    private TextView playerStatus;
    private Button resumeButton;
    private JSONObject playing;
    private long savedPosition=0;
    private int playVersion=0;
    private boolean destroyed=false,background=false;
    private ValueCallback<Uri[]> fileCallback;
    private String positionKey="";

    @Override public void onCreate(Bundle state){
        super.onCreate(state);getWindow().setStatusBarColor(Color.rgb(0,5,13));getWindow().setNavigationBarColor(Color.rgb(0,5,13));
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(0,5,13));setContentView(root);
        // Android 15 impose l'edge-to-edge : le contenu reste hors des barres système.
        root.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;});
        try{repository=new NativeRepository(this);}catch(Exception e){TextView error=new TextView(this);error.setText("Impossible de déchiffrer les sources enregistrées. Aucune donnée n’a été remplacée. Réinstallez uniquement si vous acceptez de les effacer.");error.setTextColor(Color.WHITE);error.setPadding(24,48,24,24);root.addView(error);return;}
        web=new WebView(this);web.setBackgroundColor(Color.rgb(0,5,13));root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setJavaScriptCanOpenWindowsAutomatically(false);settings.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptCookie(false);
        web.addJavascriptInterface(new Bridge(),"ApazAndroid");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return !trusted(request.getUrl());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();if(!trusted(uri))return response("text/plain",403,new byte[0]);
                String path=uri.getPath();
                try{
                    if(path!=null&&path.matches("/api/sources/[a-f0-9]{32}/(movies|series)/[a-f0-9]{24}/poster")){
                        List<String> parts=uri.getPathSegments();byte[] bytes=NativeRepository.download(repository.poster(parts.get(2),parts.get(3),parts.get(4)),5*1024*1024);
                        String mime=bytes.length>3&&bytes[0]==(byte)0xFF?"image/jpeg":bytes.length>8&&bytes[0]==(byte)0x89?"image/png":bytes.length>12&&bytes[0]=='R'&&bytes[8]=='W'?"image/webp":null;
                        if(mime==null)return response("text/plain",404,new byte[0]);return response(mime,200,bytes);
                    }
                    if(path==null||path.equals("/"))path="/index.html";
                    if(path.contains("..")||!path.matches("/[A-Za-z0-9_./-]+"))return response("text/plain",403,new byte[0]);
                    InputStream input=getAssets().open("web"+path);
                    String mime=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":"text/html";
                    Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");headers.put("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'");
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,input);
                }catch(Exception ignored){return response("text/plain",404,new byte[0]);}
            }
            @Override public void onReceivedSslError(WebView view,android.webkit.SslErrorHandler handler,android.net.http.SslError error){handler.cancel();}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try{startActivityForResult(intent,41);}catch(ActivityNotFoundException e){fileCallback.onReceiveValue(null);fileCallback=null;}return true;
            }
        });
        web.loadUrl(ORIGIN+"/index.html");
    }
    private static boolean trusted(Uri uri){return "https".equals(uri.getScheme())&&"appassets.androidplatform.net".equals(uri.getHost())&&(uri.getPort()==-1||uri.getPort()==443);}
    private static WebResourceResponse response(String mime,int code,byte[] data){return new WebResourceResponse(mime,"UTF-8",code,code==200?"OK":"Unavailable",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data));}
    private void javascript(String script){if(!destroyed&&web!=null)main.post(()->{if(!destroyed)web.evaluateJavascript(script,null);});}
    private void result(String id,int status,JSONObject value){javascript("window.__apazReply("+JSONObject.quote(id)+","+status+","+value.toString()+");");}
    private static String safe(Exception error){String m=error.getMessage();if(error instanceof IOException&&m!=null&&m.matches("^(Adresse|Le fournisseur|Catalogue|Ce fichier|Aucune vidéo|Trop de|Compte refusé|Donnez|Type de|Source introuvable|Contenu introuvable|Épisode introuvable|Fiche indisponible|Action inconnue|Les rubriques).*"))return m;return "Connexion au fournisseur impossible. Vérifiez le réseau, l’adresse et le compte, puis réessayez.";}
    final class Bridge {
        @JavascriptInterface public void call(String id,String path,String method,String body){
            if(id==null||!id.matches("[0-9]{1,9}")||path==null||!path.startsWith("/api/sources")||path.length()>4096||body==null||body.length()>64*1024*1024)return;
            io.execute(()->{try{JSONObject answer=repository.call(path,method,new JSONObject(body.isEmpty()?"{}":body));result(id,200,answer);}catch(Exception e){try{result(id,400,NativeRepository.obj("error",safe(e)));}catch(Exception ignored){}}});
        }
        @JavascriptInterface public void play(String json){
            try{JSONObject item=new JSONObject(json);main.post(()->openPlayer(item));}catch(Exception ignored){}
        }
        @JavascriptInterface public void closePlayer(){main.post(()->finishPlayer());}
    }
    private Button button(String text,Runnable action){Button b=new Button(this);b.setText(text);b.setTextColor(Color.WHITE);b.setMinHeight((int)(48*getResources().getDisplayMetrics().density));b.setOnClickListener(v->action.run());return b;}
    private void openPlayer(JSONObject item){
        finishPlayer();playing=item;savedPosition=0;
        positionKey="position:"+item.optString("source")+":"+item.optString("kind")+":"+item.optString("id")+":"+item.optString("episode");
        if(!item.optString("kind").equals("channels"))savedPosition=getPreferences(MODE_PRIVATE).getLong(positionKey,0);
        playerPanel=new LinearLayout(this);playerPanel.setOrientation(LinearLayout.VERTICAL);playerPanel.setBackgroundColor(Color.BLACK);
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.addView(button("‹ Retour",this::finishPlayer),new LinearLayout.LayoutParams(0,-2,1));bar.addView(button("Réessayer",()->{remember();preparePlayer(savedPosition);}),new LinearLayout.LayoutParams(0,-2,1));if(!item.optString("kind").equals("channels"))bar.addView(button("Début",()->preparePlayer(0)),new LinearLayout.LayoutParams(0,-2,1));playerPanel.addView(bar);
        playerStatus=new TextView(this);playerStatus.setTextColor(Color.WHITE);playerStatus.setTextSize(14);playerStatus.setPadding(16,6,16,6);playerPanel.addView(playerStatus);
        playerView=new PlayerView(this);playerView.setKeepContentOnPlayerReset(false);playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);playerView.setShowSubtitleButton(true);playerView.setShowNextButton(false);playerView.setShowPreviousButton(false);
        playerPanel.addView(playerView,new LinearLayout.LayoutParams(-1,0,1));root.addView(playerPanel,new FrameLayout.LayoutParams(-1,-1));playerView.requestFocus();getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        javascript("window.__apazPlayerState(true)");preparePlayer(savedPosition);
    }
    private void remember(){if(player==null||playing==null)return;if(player.getPlaybackState()==Player.STATE_ENDED){savedPosition=0;getPreferences(MODE_PRIVATE).edit().remove(positionKey).apply();return;}savedPosition=Math.max(0,player.getCurrentPosition());if(!playing.optString("kind").equals("channels"))getPreferences(MODE_PRIVATE).edit().putLong(positionKey,savedPosition).apply();}
    private void release(){if(player!=null){playerView.setPlayer(null);player.release();player=null;}}
    private void preparePlayer(long position){
        if(playing==null||background)return;
        if(resumeButton!=null){playerPanel.removeView(resumeButton);resumeButton=null;}
        playVersion++;final int task=playVersion;JSONObject item=playing;release();savedPosition=position;playerStatus.setText("Connexion au fournisseur…");
        io.execute(()->{try{JSONObject media=repository.resolve(item);main.post(()->{
            if(destroyed||background||task!=playVersion||playerPanel==null)return;
            try{
                DefaultHttpDataSource.Factory http=new DefaultHttpDataSource.Factory().setUserAgent("ApazPlayer/0.1 Android").setConnectTimeoutMs(15000).setReadTimeoutMs(25000);
                DefaultLoadControl buffer=new DefaultLoadControl.Builder().setBufferDurationsMs(20000,60000,2500,5000).setTargetBufferBytes(64*1024*1024).build();
                player=new ExoPlayer.Builder(this).setMediaSourceFactory(new DefaultMediaSourceFactory(http)).setLoadControl(buffer).build();playerView.setPlayer(player);
                player.setAudioAttributes(new androidx.media3.common.AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),true);player.setHandleAudioBecomingNoisy(true);
                MediaItem.Builder builder=new MediaItem.Builder().setUri(media.getString("url")).setMediaMetadata(new MediaMetadata.Builder().setTitle(media.getString("title")).build());
                player.setMediaItem(builder.build());if(!media.getBoolean("live")&&position>0)player.seekTo(position);
                player.addListener(new Player.Listener(){
                    @Override public void onPlaybackStateChanged(int state){if(task!=playVersion)return;if(state==Player.STATE_READY){playerStatus.setText(media.optString("title"));javascript("window.ApazExperience?.recordPlayback("+item.toString()+","+JSONObject.quote(media.optString("title"))+")");}if(state==Player.STATE_ENDED){getPreferences(MODE_PRIVATE).edit().remove(positionKey).apply();savedPosition=0;playerStatus.setText("Lecture terminée.");}}
                    @Override public void onPlayerError(PlaybackException error){if(task!=playVersion)return;remember();playerStatus.setText("Lecture interrompue. Réessayez. Certains codecs ou flux peuvent être incompatibles avec ce téléphone.");}
                });
                player.prepare();player.play();
            }catch(Exception ignored){playerStatus.setText("Le lecteur ne peut pas ouvrir ce contenu. Réessayez.");}
        });}catch(Exception error){main.post(()->{if(task==playVersion&&playerStatus!=null)playerStatus.setText(safe(error));});}});
    }
    private void finishPlayer(){
        playVersion++;remember();release();if(playerPanel!=null){root.removeView(playerPanel);playerPanel=null;}resumeButton=null;playing=null;getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);javascript("window.__apazPlayerState(false)");
    }
    @Override protected void onStop(){background=true;playVersion++;remember();release();super.onStop();}
    @Override protected void onStart(){super.onStart();background=false;if(playing!=null&&player==null){playerStatus.setText("Lecture en pause. Touchez Reprendre.");if(resumeButton!=null)playerPanel.removeView(resumeButton);resumeButton=button("Reprendre",()->preparePlayer(savedPosition));playerPanel.addView(resumeButton);}}
    @Override protected void onDestroy(){destroyed=true;playVersion++;remember();release();io.shutdownNow();if(web!=null){web.removeJavascriptInterface("ApazAndroid");web.destroy();}super.onDestroy();}
    @Override public void onBackPressed(){if(playerPanel!=null){finishPlayer();return;}if(web==null){super.onBackPressed();return;}if(web.canGoBack()){web.goBack();return;}web.evaluateJavascript("(()=>{let d=document.querySelector('dialog[open]');if(d){d.querySelector('[data-action=close]')?.click();return true;}let current=document.querySelector('.nav-button[aria-current]');if(current?.dataset.id!=='accueil'){document.querySelector('.nav-button[data-id=accueil]')?.click();return true;}return false;})()",value->{if(!"true".equals(value))finish();});}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==41&&fileCallback!=null){fileCallback.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);fileCallback=null;}}
}
