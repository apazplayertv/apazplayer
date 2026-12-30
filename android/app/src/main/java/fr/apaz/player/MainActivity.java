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
import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.*;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.*;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.AspectRatioFrameLayout;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

@androidx.annotation.OptIn(markerClass=androidx.media3.common.util.UnstableApi.class)
public final class MainActivity extends AppCompatActivity {
    static final String ORIGIN="https://appassets.androidplatform.net";
    private WebView web;
    private FrameLayout root;
    private NativeRepository repository;
    private CastBridge castBridge;
    private final ExecutorService io=Executors.newFixedThreadPool(3);
    private final Handler main=new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    private FrameLayout playerPanel;
    private CinemaPlayerOverlay playerOverlay;
    private final Runnable progressTick=new Runnable(){public void run(){if(playing!=null&&(player!=null||(castBridge!=null&&castBridge.isCasting()))){reportProgress(false);main.postDelayed(this,2000);}}};
    private PlayerView playerView;
    private TextView playerStatus;
    private Button resumeButton;
    private JSONObject playing;
    private JSONObject resolvedMedia;
    private long savedPosition=0;
    private int playVersion=0;
    private File imageCacheDir;
    private boolean destroyed=false,background=false,television=false,tvEditing=false;
    private ValueCallback<Uri[]> fileCallback;
    private String positionKey="";

    @Override public void onCreate(Bundle state){
        super.onCreate(state);television=((android.app.UiModeManager)getSystemService(UI_MODE_SERVICE)).getCurrentModeType()==android.content.res.Configuration.UI_MODE_TYPE_TELEVISION||(getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_TYPE_MASK)==android.content.res.Configuration.UI_MODE_TYPE_TELEVISION;if(television)setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);getWindow().setStatusBarColor(Color.rgb(0,5,13));getWindow().setNavigationBarColor(Color.rgb(0,5,13));
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        if(!television){
            castBridge=new CastBridge();
            castBridge.init(this,new CastBridge.Listener(){
                @Override public void onCastConnected(String deviceName){main.post(()->handleCastConnected(deviceName));}
                @Override public void onCastDisconnected(){main.post(()->handleCastDisconnected());}
                @Override public void onCastPlaybackChanged(boolean isPlaying){main.post(()->{if(playerOverlay!=null)playerOverlay.onCastPlaybackChanged(isPlaying);});}
                @Override public void onCastError(String message){main.post(()->{if(playerStatus!=null){playerStatus.setVisibility(View.VISIBLE);playerStatus.setText(message);}});}
            });
        }
        imageCacheDir=new File(getCacheDir(),"image-cache");
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
        }
        root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(0,5,13));setContentView(root);
        // Android 15 impose l'edge-to-edge : le contenu reste hors des barres système.
        root.setOnApplyWindowInsetsListener((v,insets)->{if(playerPanel!=null)v.setPadding(0,0,0,0);else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets;});
        try{repository=new NativeRepository(this);}catch(Exception e){showStorageRecoveryScreen();return;}
        web=new WebView(this);web.setBackgroundColor(Color.rgb(0,5,13));root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setJavaScriptCanOpenWindowsAutomatically(false);settings.setSupportMultipleWindows(false);settings.setSupportZoom(false);settings.setBuiltInZoomControls(false);settings.setDisplayZoomControls(false);
        CookieManager.getInstance().setAcceptCookie(false);
        web.addJavascriptInterface(new Bridge(),"ApazAndroid");
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView view,String url){if(television)javascript("window.ApazTV?.restoreFocus()");}
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri u=request.getUrl();
                if(allowedExternalUrl(u)){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}
                    return true;
                }
                return !trusted(u);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                if(!trusted(uri)){
                    String scheme=uri.getScheme();
                    if("https".equals(scheme)&&"panel.apazplayer.com".equals(uri.getHost()))return null;
                    if("https".equals(scheme)||"http".equals(scheme)){
                        Map<String,String> reqHeaders=request.getRequestHeaders();
                        String accept=reqHeaders!=null?String.valueOf(reqHeaders.get("Accept")):"";
                        String p=uri.getPath()!=null?uri.getPath().toLowerCase():"";
                        if(accept.contains("image/")||p.endsWith(".jpg")||p.endsWith(".jpeg")||p.endsWith(".png")||p.endsWith(".webp")||p.endsWith(".gif"))return null;
                    }
                    return response("text/plain",403,new byte[0]);
                }
                String path=uri.getPath();
                try{
                    if(path!=null&&path.matches("/api/sources/[a-f0-9]{32}/(movies|series|channels)/[a-f0-9]{24}/(poster|logo)")){
                        List<String> parts=uri.getPathSegments();byte[] bytes=cachedImage(repository.poster(parts.get(2),parts.get(3),parts.get(4)));
                        String mime=bytes.length>3&&bytes[0]==(byte)0xFF&&bytes[1]==(byte)0xD8?"image/jpeg":bytes.length>8&&bytes[0]==(byte)0x89&&bytes[1]=='P'?"image/png":bytes.length>12&&bytes[0]=='R'&&bytes[8]=='W'?"image/webp":null;
                        if(mime==null)return response("text/plain",404,new byte[0]);return imageResponse(mime,bytes);
                    }
                    if(path==null||path.equals("/"))path="/index.html";
                    if(path.contains("..")||!path.matches("/[A-Za-z0-9_./-]+"))return response("text/plain",403,new byte[0]);
                    InputStream input=getAssets().open("web"+path);
                    String mime=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":"text/html";
                    Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: http:; connect-src 'self' https://panel.apazplayer.com; frame-src 'none'; object-src 'none'; base-uri 'none'");
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,input);
                }catch(Exception ignored){return response("text/plain",404,new byte[0]);}
            }
            @Override public void onReceivedSslError(WebView view,android.webkit.SslErrorHandler handler,android.net.http.SslError error){handler.cancel();}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(!destroyed&&view==web){
                    main.post(()->{
                        if(destroyed||root==null)return;
                        try{root.removeView(web);web.removeJavascriptInterface("ApazAndroid");web.destroy();}catch(Exception ignored){}
                        web=null;
                        recreate();
                    });
                }
                return true;
            }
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
    private static boolean allowedExternalUrl(Uri u){
        if(u==null||!"https".equals(u.getScheme()))return false;
        String host=u.getHost();
        if(BuildConfig.PLAY_DISTRIBUTION){
            String path=u.getPath();
            return ("apazplayer.com".equals(host)||"www.apazplayer.com".equals(host))
                && path!=null && (path.equals("/privacy.html")||path.equals("/privacy"));
        }
        return "apazplayer.com".equals(host)||"www.apazplayer.com".equals(host)||"panel.apazplayer.com".equals(host)||"apazplayer-panel.vercel.app".equals(host);
    }
    private static WebResourceResponse response(String mime,int code,byte[] data){return new WebResourceResponse(mime,"UTF-8",code,code==200?"OK":"Unavailable",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data));}
    private static WebResourceResponse imageResponse(String mime,byte[] data){Map<String,String> h=new HashMap<>();h.put("Cache-Control","private, max-age=3600");h.put("X-Content-Type-Options","nosniff");return new WebResourceResponse(mime,"UTF-8",200,"OK",h,new ByteArrayInputStream(data));}
    private byte[] cachedImage(String url)throws Exception {
        String key=NativeRepository.hash(url)+".img";
        File target=new File(imageCacheDir,key);
        if(target.isFile()&&target.length()>0&&target.length()<=5*1024*1024&&System.currentTimeMillis()-target.lastModified()<86400_000L){
            try(FileInputStream in=new FileInputStream(target);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);
                target.setLastModified(System.currentTimeMillis());
                return out.toByteArray();
            }catch(IOException ignored){}
        }
        byte[] data=NativeRepository.download(url,5*1024*1024);
        if(data.length>0&&data.length<=5*1024*1024){
            try{
                if(!imageCacheDir.exists())imageCacheDir.mkdirs();
                File tmp=new File(imageCacheDir,key+".tmp");
                try(FileOutputStream out=new FileOutputStream(tmp)){out.write(data);}
                tmp.renameTo(target);
                File[] files=imageCacheDir.listFiles();
                if(files!=null&&files.length>400){
                    Arrays.sort(files,Comparator.comparingLong(File::lastModified));
                    for(int i=0;i<files.length-300;i++)files[i].delete();
                }
            }catch(IOException ignored){}
        }
        return data;
    }
    private void javascript(String script){if(!destroyed&&web!=null)main.post(()->{if(!destroyed)web.evaluateJavascript(script,null);});}
    private void result(String id,int status,JSONObject value){javascript("window.__apazReply("+JSONObject.quote(id)+","+status+","+value.toString()+");");}
    private static String safe(Exception error){String m=error.getMessage();if(error instanceof IOException&&m!=null&&m.matches("^(Adresse|Le fournisseur|Catalogue|Ce fichier|Aucune vidéo|Trop de|Compte refusé|Donnez|Type de|Source introuvable|Contenu introuvable|Épisode introuvable|Fiche indisponible|Action inconnue|Les rubriques).*"))return m;return "Connexion au fournisseur impossible. Vérifiez le réseau, l’adresse et le compte, puis réessayez.";}
    final class Bridge {
        @JavascriptInterface public String info(){try{return NativeRepository.obj("platform","android","television",television,"version",getPackageManager().getPackageInfo(getPackageName(),0).versionName,"canSelfUpdate",AppUpdater.canSelfUpdate(),"playStore",BuildConfig.PLAY_DISTRIBUTION).toString();}catch(Exception ignored){return "{\"platform\":\"android\",\"version\":\"Inconnue\",\"canSelfUpdate\":false,\"playStore\":"+BuildConfig.PLAY_DISTRIBUTION+"}";}}
        @JavascriptInterface public void checkUpdate(){io.execute(()->{try{String ver=getPackageManager().getPackageInfo(getPackageName(),0).versionName;JSONObject res=AppUpdater.checkLatest(ver);javascript("window.__apazUpdateResult?.("+res.toString()+")");}catch(Exception ignored){}});}
        @JavascriptInterface public void installUpdate(String url){io.execute(()->AppUpdater.downloadAndInstall(MainActivity.this,url,(state,progress,message)->javascript("window.__apazUpdateProgress?.("+JSONObject.quote(state)+","+progress+","+JSONObject.quote(message)+")")));}
        @JavascriptInterface public void setTextEditing(boolean editing){if(!television)return;main.post(()->{tvEditing=editing;android.view.inputmethod.InputMethodManager keyboard=(android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE);if(editing){web.requestFocus();keyboard.showSoftInput(web,android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);}else keyboard.hideSoftInputFromWindow(web.getWindowToken(),0);});}
        @JavascriptInterface public void call(String id,String path,String method,String body){
            if(id==null||!id.matches("[0-9]{1,9}"))return;
            if(path==null||!(path.startsWith("/api/sources")||path.startsWith("/api/license"))||path.length()>4096||body==null||body.length()>64*1024*1024){try{result(id,400,NativeRepository.obj("error","Requête invalide."));}catch(Exception ignored){}return;}
            io.execute(()->{try{JSONObject answer=repository.call(path,method,new JSONObject(body.isEmpty()?"{}":body));result(id,200,answer);}catch(OutOfMemoryError oom){try{System.gc();result(id,503,NativeRepository.obj("error","Catalogue trop volumineux pour la mémoire de cet appareil."));}catch(Throwable ignored){}}catch(Throwable e){try{result(id,400,NativeRepository.obj("error",e instanceof Exception?safe((Exception)e):"Erreur interne de l’application."));}catch(Throwable ignored){}}});
        }
        @JavascriptInterface public void play(String json){
            try{JSONObject item=new JSONObject(json);main.post(()->openPlayer(item));}catch(Exception ignored){}
        }
        @JavascriptInterface public void closePlayer(){main.post(()->finishPlayer());}
        @JavascriptInterface public void openExternal(String url){
            if(url==null||url.length()>2048)return;
            Uri u=Uri.parse(url);
            if(!allowedExternalUrl(u))return;
            main.post(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}});
        }
    }
    private void showStorageRecoveryScreen(){
        float d=getResources().getDisplayMetrics().density;
        LinearLayout card=new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(Math.round(28*d),Math.round(28*d),Math.round(28*d),Math.round(28*d));
        android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
        bg.setColor(0xFF071222);
        bg.setCornerRadius(16*d);
        bg.setStroke(Math.round(1*d),0xFF2B4A6F);
        card.setBackground(bg);

        TextView title=new TextView(this);
        title.setText("Impossible d’ouvrir les sources enregistrées");
        title.setTextColor(Color.WHITE);
        title.setTextSize(20);
        title.setTypeface(null,android.graphics.Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        card.addView(title);

        TextView body=new TextView(this);
        body.setText("Les données locales chiffrées sont illisibles (par exemple après un redémarrage de l’appareil). Votre licence reste intacte.");
        body.setTextColor(0xFFCBD5E1);
        body.setTextSize(15);
        body.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams bodyLp=new LinearLayout.LayoutParams(-1,-2);
        bodyLp.topMargin=Math.round(12*d);
        bodyLp.bottomMargin=Math.round(24*d);
        card.addView(body,bodyLp);

        Button retry=button("Réessayer",this::recreate);
        retry.setFocusable(true);
        retry.setFocusableInTouchMode(true);
        if(!television){
            android.graphics.drawable.GradientDrawable btnBg=new android.graphics.drawable.GradientDrawable();
            btnBg.setColor(0xFF1D4ED8);btnBg.setCornerRadius(10*d);
            retry.setBackground(btnBg);
        }
        LinearLayout.LayoutParams btnLp=new LinearLayout.LayoutParams(-1,-2);
        btnLp.bottomMargin=Math.round(12*d);
        card.addView(retry,btnLp);

        Button reset=button("Réinitialiser les sources locales",()->{
            NativeRepository.resetLocalSources(this);
            recreate();
        });
        reset.setFocusable(true);
        reset.setFocusableInTouchMode(true);
        if(!television){
            android.graphics.drawable.GradientDrawable btnBg=new android.graphics.drawable.GradientDrawable();
            btnBg.setColor(0xFF334155);btnBg.setCornerRadius(10*d);
            reset.setBackground(btnBg);
        }
        card.addView(reset,new LinearLayout.LayoutParams(-1,-2));

        int maxWidth=Math.min(Math.round(520*d),Math.max(Math.round(280*d),getResources().getDisplayMetrics().widthPixels-Math.round(48*d)));
        FrameLayout.LayoutParams cardLp=new FrameLayout.LayoutParams(maxWidth,-2,Gravity.CENTER);
        root.addView(card,cardLp);
        retry.requestFocus();
    }
    private Button button(String text,Runnable action){Button b=new Button(this);b.setText(text);b.setTextColor(Color.WHITE);if(television){b.setTextSize(16);b.setBackgroundResource(fr.apaz.player.R.drawable.tv_control_background);b.setPadding(20,10,20,10);b.setOnFocusChangeListener((v,focused)->{b.setTextColor(focused?Color.rgb(0,5,13):Color.WHITE);if(focused&&playerView!=null)playerView.setControllerShowTimeoutMs(0);});}b.setMinHeight((int)(48*getResources().getDisplayMetrics().density));b.setOnClickListener(v->action.run());return b;}
    private void openPlayer(JSONObject item){
        finishPlayer();playing=item;savedPosition=0;
        positionKey="position:"+item.optString("source")+":"+item.optString("kind")+":"+item.optString("id")+":"+item.optString("episode");
        if(!item.optBoolean("restart")&&!item.optString("kind").equals("channels"))savedPosition=getPreferences(MODE_PRIVATE).getLong(positionKey,0);
        playerPanel=new FrameLayout(this);playerPanel.setBackgroundColor(Color.BLACK);
        playerView=new PlayerView(this);playerView.setKeepContentOnPlayerReset(false);playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);playerView.setShowSubtitleButton(false);playerView.setShowNextButton(false);playerView.setShowPreviousButton(false);
        playerView.setResizeMode(AspectRatioFrameLayout.RESIZE_MODE_FIT);
        playerView.setControllerShowTimeoutMs(3000);playerView.setControllerHideOnTouch(true);
        if(television)playerView.setControllerAnimationEnabled(false);
        playerPanel.addView(playerView,new FrameLayout.LayoutParams(-1,-1));
        FrameLayout hudLayer=new FrameLayout(this);
        playerOverlay=new CinemaPlayerOverlay(this,playerView,hudLayer,item,television,castBridge,new CinemaPlayerOverlay.Callbacks(){
            @Override public void onBack(){finishPlayer();}
            @Override public void onRetry(){remember();preparePlayer(savedPosition);}
            @Override public void onPrevChannel(){javascript("window.__apazPrevChannel()");}
            @Override public void onNextChannel(){javascript("window.__apazNextChannel()");}
            @Override public void onLastChannel(){javascript("window.__apazLastChannel()");}
            @Override public void onNextEpisode(){javascript("window.__apazNextEpisode()");}
            @Override public void onTrackPreference(String type,String language,boolean enabled){javascript("window.ApazComfort?.trackPreference({type:"+JSONObject.quote(type)+",language:"+JSONObject.quote(language)+",enabled:"+enabled+"})");}
            @Override public void onExternalPlayer(){openExternalPlayer();}
        });
        playerPanel.addView(playerOverlay,new FrameLayout.LayoutParams(-1,-1));
        playerPanel.addView(hudLayer,new FrameLayout.LayoutParams(-1,-1));
        playerView.setControllerVisibilityListener((PlayerView.ControllerVisibilityListener)visibility->{if(playerOverlay!=null)playerOverlay.onControllerVisibilityChanged(visibility);});
        playerStatus=new TextView(this);playerStatus.setTextColor(0xFF9FE7FF);playerStatus.setTextSize(14);playerStatus.setGravity(Gravity.CENTER);
        float d=getResources().getDisplayMetrics().density;
        playerStatus.setPadding(Math.round(22*d),Math.round(11*d),Math.round(22*d),Math.round(11*d));
        android.graphics.drawable.GradientDrawable statusBg=new android.graphics.drawable.GradientDrawable();
        statusBg.setColor(0xE0071222);statusBg.setCornerRadius(24*d);statusBg.setStroke(Math.round(1*d),0xFF45B8FF);
        playerStatus.setBackground(statusBg);
        playerPanel.addView(playerStatus,new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
        root.addView(playerPanel,new FrameLayout.LayoutParams(-1,-1));if(television)web.setVisibility(View.INVISIBLE);playerView.requestFocus();getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);configurePlayerScreen(true);
        if(repository!=null){
            String kind=item.optString("kind","");
            String liveState="channels".equals(kind)?"playing_live":"movies".equals(kind)?"playing_vod":"series".equals(kind)?"playing_series":"playing_live";
            repository.setLiveState(liveState,item.optString("source",""));
        }
        javascript("window.__apazPlayerState(true)");preparePlayer(savedPosition);
    }
    private void reportProgress(boolean complete){
        if(playing==null||playing.optString("kind").equals("channels"))return;
        long pos,duration;
        if(castBridge!=null&&castBridge.isCasting()){pos=castBridge.getCurrentPosition();duration=castBridge.getDuration();}
        else if(player!=null){pos=player.getCurrentPosition();duration=player.getDuration();}
        else return;
        javascript("window.__apazPlayerProgress?.("+Math.max(0,pos/1000.0)+","+(duration>0?duration/1000.0:0)+","+complete+")");
    }
    private void handleCastConnected(String deviceName){
        if(playing==null||playerPanel==null)return;
        remember();release();
        if(playerOverlay!=null)playerOverlay.setCastMode(true,deviceName);
        if(playerStatus!=null){playerStatus.setVisibility(View.VISIBLE);playerStatus.setText("Diffusion sur "+deviceName+"…");}
        if(resolvedMedia!=null){
            try{
                castBridge.loadMedia(resolvedMedia.getString("url"),resolvedMedia.optString("title"),resolvedMedia.optBoolean("live",false),savedPosition);
                main.removeCallbacks(progressTick);main.postDelayed(progressTick,2000);
            }catch(Exception ignored){}
        }
    }
    private void handleCastDisconnected(){
        if(playerOverlay!=null)playerOverlay.setCastMode(false,null);
        if(playing!=null&&playerPanel!=null&&!background){
            preparePlayer(savedPosition);
        }
    }
    private void openExternalPlayer(){
        if(resolvedMedia==null)return;
        String url=resolvedMedia.optString("url","");
        if(url.isEmpty())return;
        if(player!=null&&player.isPlaying())player.pause();
        try{
            Intent intent=new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(Uri.parse(url),"video/*");
            intent.putExtra("title",resolvedMedia.optString("title","ApazPlayer"));
            startActivity(Intent.createChooser(intent,"Ouvrir / Caster avec…"));
        }catch(Exception ignored){
            if(playerStatus!=null){playerStatus.setVisibility(View.VISIBLE);playerStatus.setText("Aucun lecteur externe compatible trouvé.");}
        }
    }
    private String errorCode(Exception error){
        Throwable cause=error;while(cause!=null){if(cause instanceof androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException)return String.valueOf(((androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException)cause).responseCode);cause=cause.getCause();}
        if(error instanceof PlaybackException){int code=((PlaybackException)error).errorCode;if(code>=3000&&code<5000)return "codec";if(code>=2000&&code<3000)return "network";}
        String message=error.getMessage();if(message!=null){if(message.startsWith("Compte refusé"))return "auth";if(message.startsWith("Contenu introuvable")||message.startsWith("Épisode introuvable"))return "not_found";if(error instanceof java.net.SocketTimeoutException||error instanceof java.net.ConnectException||error instanceof java.net.UnknownHostException)return "network";java.util.regex.Matcher http=java.util.regex.Pattern.compile("HTTP (401|403|404|429)").matcher(message);if(http.find())return http.group(1);}
        return "unknown";
    }
    private void playbackError(Exception error){JSONObject item=playing;String code=errorCode(error);finishPlayer();javascript("window.ApazComfort?.playerError({code:"+JSONObject.quote(code)+"},"+item+")");}
    private void remember(){
        reportProgress(player!=null&&player.getPlaybackState()==Player.STATE_ENDED);
        if(playing==null)return;
        if(castBridge!=null&&castBridge.isCasting()){
            savedPosition=Math.max(0,castBridge.getCurrentPosition());
            if(!playing.optString("kind").equals("channels"))getPreferences(MODE_PRIVATE).edit().putLong(positionKey,savedPosition).apply();
            return;
        }
        if(player==null)return;
        if(player.getPlaybackState()==Player.STATE_ENDED){savedPosition=0;getPreferences(MODE_PRIVATE).edit().remove(positionKey).apply();return;}
        savedPosition=Math.max(0,player.getCurrentPosition());
        if(!playing.optString("kind").equals("channels"))getPreferences(MODE_PRIVATE).edit().putLong(positionKey,savedPosition).apply();
    }
    private void release(){main.removeCallbacks(progressTick);if(player!=null){playerView.setPlayer(null);player.release();player=null;}}
    private void preparePlayer(long position){
        if(playing==null||background)return;
        if(resumeButton!=null){playerPanel.removeView(resumeButton);resumeButton=null;}
        playVersion++;final int task=playVersion;JSONObject item=playing;release();savedPosition=position;playerStatus.setVisibility(View.VISIBLE);playerStatus.setText("Connexion au fournisseur…");
        io.execute(()->{try{JSONObject media=repository.resolve(item);main.post(()->{
            if(destroyed||background||task!=playVersion||playerPanel==null)return;
            resolvedMedia=media;
            if(castBridge!=null&&castBridge.isCasting()){
                try{
                    if(playerOverlay!=null){playerOverlay.bindPlayer(null,media.optString("title"));playerOverlay.setCastMode(true,castBridge.getDeviceName());}
                    playerStatus.setVisibility(View.VISIBLE);playerStatus.setText("Diffusion sur "+castBridge.getDeviceName());
                    castBridge.loadMedia(media.getString("url"),media.optString("title"),media.optBoolean("live",false),position);
                    javascript("window.ApazExperience?.recordPlayback("+item.toString()+","+JSONObject.quote(media.optString("title"))+")");
                    main.removeCallbacks(progressTick);main.postDelayed(progressTick,2000);
                }catch(Exception error){playbackError(error);}
                return;
            }
            try{
                DefaultHttpDataSource.Factory http=new DefaultHttpDataSource.Factory().setUserAgent("ApazPlayer/"+BuildConfig.VERSION_NAME+" Android").setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(15000).setReadTimeoutMs(25000);
                DefaultLoadControl buffer=new DefaultLoadControl.Builder().setBufferDurationsMs(15000,45000,2500,5000).setTargetBufferBytes(32*1024*1024).build();
                DefaultRenderersFactory renderers=new DefaultRenderersFactory(this).setEnableDecoderFallback(true);
                player=new ExoPlayer.Builder(this,renderers).setMediaSourceFactory(new DefaultMediaSourceFactory(http)).setLoadControl(buffer).build();
                player.setVolume(1.0f);
                playerView.setPlayer(player);
                if(playerOverlay!=null)playerOverlay.bindPlayer(player,media.optString("title"));
                JSONObject prefs=item.optJSONObject("preferences");if(prefs!=null){TrackSelectionParameters.Builder parameters=player.getTrackSelectionParameters().buildUpon();String audio=prefs.optString("audioLanguage"),sub=prefs.optString("subtitleLanguage");if(!audio.equals("auto"))parameters.setPreferredAudioLanguage(audio);if(!sub.equals("auto")&&!sub.equals("off"))parameters.setPreferredTextLanguage(sub);parameters.setTrackTypeDisabled(C.TRACK_TYPE_TEXT,sub.equals("off"));player.setTrackSelectionParameters(parameters.build());}
                player.setAudioAttributes(new androidx.media3.common.AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),true);player.setHandleAudioBecomingNoisy(true);
                MediaItem.Builder builder=new MediaItem.Builder().setUri(media.getString("url")).setMediaMetadata(new MediaMetadata.Builder().setTitle(media.getString("title")).build());
                player.setMediaItem(builder.build());if(!media.getBoolean("live")&&position>0)player.seekTo(position);
                final boolean[] recorded={false};
                player.addListener(new Player.Listener(){
                    @Override public void onPlaybackStateChanged(int state){if(task!=playVersion)return;if(state==Player.STATE_READY){playerStatus.setVisibility(View.GONE);if(!recorded[0]){recorded[0]=true;javascript("window.ApazExperience?.recordPlayback("+item.toString()+","+JSONObject.quote(media.optString("title"))+")");}}if(state==Player.STATE_ENDED){getPreferences(MODE_PRIVATE).edit().remove(positionKey).apply();savedPosition=0;reportProgress(true);javascript("window.__apazPlayerEnded?.()");playerStatus.setVisibility(View.VISIBLE);playerStatus.setText("Lecture terminée.");playerView.showController();}}
                    @Override public void onPlayerError(PlaybackException error){if(task!=playVersion)return;playbackError(error);}
                });
                player.prepare();player.play();main.removeCallbacks(progressTick);main.postDelayed(progressTick,2000);
            }catch(Exception error){playbackError(error);}
        });}catch(Exception error){main.post(()->{if(task==playVersion&&playerStatus!=null)playbackError(error);});}});
    }
    private void finishPlayer(){
        playVersion++;remember();release();if(castBridge!=null&&castBridge.isCasting())castBridge.stopMedia();resolvedMedia=null;if(playerOverlay!=null){playerOverlay.release();playerOverlay=null;}if(playerPanel!=null){root.removeView(playerPanel);playerPanel=null;}resumeButton=null;playing=null;getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);configurePlayerScreen(false);if(repository!=null)repository.setLiveState("browsing",null);if(television&&web!=null){web.setVisibility(View.VISIBLE);web.requestFocus();}javascript("window.__apazPlayerState(false)");
    }
    private void configurePlayerScreen(boolean enabled){
        if(Build.VERSION.SDK_INT>=30){getWindow().setDecorFitsSystemWindows(!enabled);WindowInsetsController controller=getWindow().getInsetsController();if(controller!=null){if(enabled){controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);controller.hide(WindowInsets.Type.systemBars());}else controller.show(WindowInsets.Type.systemBars());}}
        else getWindow().getDecorView().setSystemUiVisibility(enabled?View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE:View.SYSTEM_UI_FLAG_VISIBLE);
        if(Build.VERSION.SDK_INT>=28){WindowManager.LayoutParams attributes=getWindow().getAttributes();attributes.layoutInDisplayCutoutMode=enabled?WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES:WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;getWindow().setAttributes(attributes);}
        if(enabled)root.setPadding(0,0,0,0);root.requestApplyInsets();
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration newConfig){
        super.onConfigurationChanged(newConfig);
        if(playerPanel!=null){
            configurePlayerScreen(true);
            playerPanel.requestLayout();
            if(playerView!=null)playerView.requestLayout();
        }else if(root!=null){
            root.requestApplyInsets();
        }
    }
    @Override public void onWindowFocusChanged(boolean hasFocus){super.onWindowFocusChanged(hasFocus);if(hasFocus&&playerPanel!=null)configurePlayerScreen(true);}
    @Override protected void onStop(){background=true;playVersion++;remember();if(repository!=null)repository.stopHeartbeat();if(castBridge==null||!castBridge.isCasting())release();super.onStop();}
    @Override protected void onStart(){super.onStart();background=false;if(repository!=null)repository.startHeartbeat();if(playing!=null&&player==null&&(castBridge==null||!castBridge.isCasting())){configurePlayerScreen(true);playerStatus.setVisibility(View.GONE);if(resumeButton!=null)playerPanel.removeView(resumeButton);resumeButton=button("▶ Reprendre la lecture",()->preparePlayer(savedPosition));resumeButton.setFocusable(true);resumeButton.setFocusableInTouchMode(true);playerPanel.addView(resumeButton,new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));resumeButton.requestFocus();}}
    @Override protected void onDestroy(){destroyed=true;playVersion++;remember();if(repository!=null)repository.stopHeartbeat();release();if(castBridge!=null){castBridge.release();castBridge=null;}io.shutdownNow();if(web!=null){web.removeJavascriptInterface("ApazAndroid");web.destroy();}super.onDestroy();}
    @Override public void onBackPressed(){handleBack();}
    private void handleBack(){if(playerPanel!=null){if(playerOverlay!=null&&playerOverlay.isTrackPickerOpen()){playerOverlay.closeTrackPicker();return;}if(television&&playerView.isControllerFullyVisible()){playerView.hideController();playerView.requestFocus();}else finishPlayer();return;}if(tvEditing){tvEditing=false;javascript("window.ApazTV?.endEdit()");return;}if(web==null){finish();return;}if(web.canGoBack()){web.goBack();return;}if(television){web.evaluateJavascript("window.ApazTV?.back()===true",value->{if(!"true".equals(value))navigateBack();});return;}navigateBack();}
    private void navigateBack(){if(web==null){finish();return;}web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.querySelector('[data-action=close]')?.click();return true;}const current=document.querySelector('.nav-button[aria-current]');if(current?.dataset.id!=='accueil'){document.querySelector('.nav-button[data-id=accueil]')?.click();return true;}return false;})()",value->{if(!"true".equals(value))finish();});}
    @Override public boolean dispatchKeyEvent(KeyEvent event){
        if(!television)return super.dispatchKeyEvent(event);
        int code=event.getKeyCode();boolean down=event.getAction()==KeyEvent.ACTION_DOWN;
        if(code==KeyEvent.KEYCODE_BUTTON_B){if(down&&event.getRepeatCount()==0)onBackPressed();return true;}if(code==KeyEvent.KEYCODE_BACK)return super.dispatchKeyEvent(event);
        if(playerPanel!=null&&playerView!=null){
            if(down&&code==KeyEvent.KEYCODE_CHANNEL_UP){javascript("window.__apazNextChannel()");return true;}
            if(down&&code==KeyEvent.KEYCODE_CHANNEL_DOWN){javascript("window.__apazPrevChannel()");return true;}
            if(resumeButton!=null&&resumeButton.hasFocus())return super.dispatchKeyEvent(event);
            if(playerOverlay!=null&&playerOverlay.handleTvKey(event))return true;
            return super.dispatchKeyEvent(event);
        }
        if(tvEditing||web==null)return super.dispatchKeyEvent(event);
        String key=code==KeyEvent.KEYCODE_DPAD_UP?"ArrowUp":code==KeyEvent.KEYCODE_DPAD_DOWN?"ArrowDown":code==KeyEvent.KEYCODE_DPAD_LEFT?"ArrowLeft":code==KeyEvent.KEYCODE_DPAD_RIGHT?"ArrowRight":(code==KeyEvent.KEYCODE_DPAD_CENTER||code==KeyEvent.KEYCODE_ENTER||code==KeyEvent.KEYCODE_NUMPAD_ENTER||code==KeyEvent.KEYCODE_BUTTON_A)?"Enter":null;
        if(key!=null){if(down&&(!key.equals("Enter")||event.getRepeatCount()==0))javascript("window.ApazTV?.key("+JSONObject.quote(key)+")");return true;}
        return super.dispatchKeyEvent(event);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==41&&fileCallback!=null){fileCallback.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);fileCallback=null;}}
}
