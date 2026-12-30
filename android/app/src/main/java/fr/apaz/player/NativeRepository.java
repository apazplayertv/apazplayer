package fr.apaz.player;

import android.content.Context;
import android.net.Uri;
import android.util.AtomicFile;
import android.util.JsonReader;
import android.util.JsonToken;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.*;
import java.util.zip.GZIPInputStream;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Tous les secrets restent dans le stockage privé chiffré de l’appareil. */
final class NativeRepository {
    private static final String KEYSTORE_ALIAS="apaz.catalogue";
    private final AtomicFile file;
    private final AtomicFile keyFile;
    private final SecretKey injectedKey;
    private final LicenseClient license;
    private JSONArray sources=new JSONArray();
    private final Map<String,JSONObject> details=new LinkedHashMap<>();
    private final Map<String,Map<String,JSONObject>> entryIndex=new HashMap<>();
    NativeRepository(Context context)throws Exception {this(context,null);}
    NativeRepository(Context context,SecretKey injectedKey)throws Exception {
        this.injectedKey=injectedKey;
        boolean tv=((android.app.UiModeManager)context.getSystemService(Context.UI_MODE_SERVICE)).getCurrentModeType()==android.content.res.Configuration.UI_MODE_TYPE_TELEVISION;
        this.license=new LicenseClient(context,tv);
        file=new AtomicFile(new File(context.getFilesDir(),"catalogue.enc"));
        keyFile=new AtomicFile(new File(context.getFilesDir(),"catalogue.key"));
        if(atomicExists(file)){
            byte[] encrypted=file.readFully();
            byte[] plain;
            boolean migratedFromLegacy=false;
            if(injectedKey!=null){
                plain=decryptBytes(encrypted,injectedKey);
            }else{
                byte[] decoded=null;
                Exception firstError=null;
                SecretKey localKey=readLocalKey();
                if(localKey!=null){
                    try{decoded=decryptBytes(encrypted,localKey);}catch(Exception e){firstError=e;}
                }
                if(decoded==null){
                    SecretKey legacyKey=readLegacyKeyStoreKey();
                    if(legacyKey!=null){
                        try{decoded=decryptBytes(encrypted,legacyKey);migratedFromLegacy=true;}catch(Exception e){if(firstError==null)firstError=e;}
                    }
                }
                if(decoded==null){
                    if(firstError!=null)throw firstError;
                    throw new IOException("Clé de déchiffrement introuvable.");
                }
                plain=decoded;
            }
            sources=new JSONArray(new String(plain,StandardCharsets.UTF_8));
            if(migratedFromLegacy){
                try{save();}catch(Exception ignored){}
            }
        }
        syncLicenseSourceCounts(false);
    }
    static void resetLocalSources(Context context){
        File dir=context.getFilesDir();
        new File(dir,"catalogue.enc").delete();
        new File(dir,"catalogue.enc.bak").delete();
        new File(dir,"catalogue.key").delete();
        new File(dir,"catalogue.key.bak").delete();
        try{
            KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
            if(store.containsAlias(KEYSTORE_ALIAS))store.deleteEntry(KEYSTORE_ALIAS);
        }catch(Throwable ignored){}
    }
    private static boolean atomicExists(AtomicFile target){
        File base=target.getBaseFile();
        return base.exists()||new File(base.getPath()+".bak").exists();
    }
    private static byte[] decryptBytes(byte[] encrypted,SecretKey secretKey)throws Exception {
        if(encrypted.length<28)throw new IOException("Sauvegarde illisible.");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,secretKey,new GCMParameterSpec(128,Arrays.copyOfRange(encrypted,0,12)));
        return cipher.doFinal(Arrays.copyOfRange(encrypted,12,encrypted.length));
    }
    private SecretKey readLocalKey(){
        if(!atomicExists(keyFile))return null;
        try{
            byte[] raw=keyFile.readFully();
            if(raw.length==32)return new SecretKeySpec(raw,"AES");
        }catch(Exception ignored){}
        return null;
    }
    private SecretKey getOrCreateLocalKey()throws Exception {
        SecretKey existing=readLocalKey();
        if(existing!=null)return existing;
        byte[] raw=new byte[32];
        new SecureRandom().nextBytes(raw);
        FileOutputStream stream=keyFile.startWrite();
        try{stream.write(raw);keyFile.finishWrite(stream);}catch(Exception e){keyFile.failWrite(stream);throw e;}
        return new SecretKeySpec(raw,"AES");
    }
    private static SecretKey readLegacyKeyStoreKey(){
        try{
            KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
            if(!store.containsAlias(KEYSTORE_ALIAS))return null;
            Key k=store.getKey(KEYSTORE_ALIAS,null);
            return k instanceof SecretKey?(SecretKey)k:null;
        }catch(Throwable ignored){
            return null;
        }
    }
    private void syncLicenseSourceCounts(boolean notify){
        int total=sources.length(),xtream=0,m3u=0;
        for(int i=0;i<total;i++){
            JSONObject s=sources.optJSONObject(i);if(s==null)continue;
            String t=s.optString("type","");
            if("xtream".equals(t))xtream++;
            else if("m3u".equals(t))m3u++;
        }
        if(notify)license.notifySourcesChanged(total,xtream,m3u);
        else license.setLocalSourceCounts(total,xtream,m3u);
    }
    void startHeartbeat(){
        syncLicenseSourceCounts(false);
        license.startHeartbeatLoop();
    }
    void stopHeartbeat(){
        license.stopHeartbeatLoop();
    }
    void setLiveState(String state, String sourceId){
        String sourceType=null;
        String playlistId=null;
        String playlistName=null;
        boolean updatePlaylist=false;
        if(sourceId!=null&&!sourceId.isEmpty()){
            updatePlaylist=true;
            for(int i=0;i<sources.length();i++){
                JSONObject s=sources.optJSONObject(i);if(s==null)continue;
                if(sourceId.equals(s.optString("id",""))){
                    String t=s.optString("type","");
                    if("xtream".equals(t)||"m3u".equals(t)||"portal".equals(t))sourceType=t;
                    playlistId=s.optString("id","");
                    playlistName=s.optString("name","");
                    break;
                }
            }
        }
        license.setLiveState(state,sourceType,playlistId,playlistName,updatePlaylist);
    }
    private SecretKey key()throws Exception {
        if(injectedKey!=null)return injectedKey;
        return getOrCreateLocalKey();
    }
    private void save()throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());
        FileOutputStream stream=file.startWrite();
        try{
            stream.write(cipher.getIV());
            BufferedOutputStream bos=new BufferedOutputStream(stream,16384);
            OutputStream nonClosing=new FilterOutputStream(bos){
                @Override public void write(byte[] b,int off,int len)throws IOException{out.write(b,off,len);}
                @Override public void close()throws IOException{out.flush();}
            };
            try(CipherOutputStream cos=new CipherOutputStream(nonClosing,cipher);
                Writer writer=new OutputStreamWriter(cos,StandardCharsets.UTF_8)){
                writer.write(sources.toString());
                writer.flush();
            }
            bos.flush();
            file.finishWrite(stream);
        }catch(Exception e){
            file.failWrite(stream);
            throw e;
        }
    }
    static JSONObject obj(Object... pairs)throws JSONException {JSONObject o=new JSONObject();for(int i=0;i<pairs.length;i+=2)o.put((String)pairs[i],pairs[i+1]);return o;}
    static String sha256Hex(String value)throws Exception {byte[] bytes=MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));StringBuilder b=new StringBuilder();for(byte v:bytes)b.append(String.format(Locale.ROOT,"%02x",v&255));return b.toString();}
    static String hash(String value)throws Exception {return sha256Hex(value).substring(0,24);}
    static String canonicalSourceId(JSONObject p)throws Exception {
        String type=p.optString("type","");
        String key;
        if("xtream".equals(type)){
            String server=http(p.optString("server","")).replaceAll("(?:player_api|panel_api|get)\\.php.*$","").trim().toLowerCase(Locale.ROOT);
            if(!server.isEmpty()&&!server.endsWith("/"))server+="/";
            String username=p.optString("username","").trim();
            String password=p.optString("password","");
            key="apaz-src:xtream|"+server+"|"+username+"|"+password;
        }else if("m3u".equals(type)){
            String url=p.optString("url","").trim();
            if(!url.isEmpty())key="apaz-src:m3u|"+url;
            else key="apaz-src:m3u-file|"+sha256Hex(p.optString("text",""));
        }else{
            key="apaz-src:other|"+type+"|"+p.toString();
        }
        return sha256Hex(key).substring(0,32);
    }
    static String norm(String s){return Normalizer.normalize(s,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);}
    static String http(String value)throws Exception {
        URI uri=new URI(value.trim());String scheme=uri.getScheme();
        if(!("http".equalsIgnoreCase(scheme)||"https".equalsIgnoreCase(scheme))||uri.getHost()==null||uri.getUserInfo()!=null)throw new IOException("Adresse HTTP ou HTTPS invalide.");
        return uri.toASCIIString();
    }
    static byte[] download(String address,int limit)throws Exception {
        String next=http(address);
        for(int hop=0;hop<6;hop++){
            HttpURLConnection c=(HttpURLConnection)new URL(next).openConnection();
            c.setConnectTimeout(15000);c.setReadTimeout(60000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","ApazPlayer/0.5.1 Android");c.setRequestProperty("Accept-Encoding","gzip");
            try{
                int status=c.getResponseCode();
                if(status>=300&&status<400){String location=c.getHeaderField("Location");if(location==null)throw new IOException("Redirection invalide.");next=http(new URI(next).resolve(location).toString());continue;}
                if(status<200||status>=300)throw new IOException("Le fournisseur a refusé la connexion (HTTP "+status+").");
                if(c.getContentLengthLong()>limit)throw new IOException("Catalogue trop volumineux.");
                InputStream input=c.getInputStream();if("gzip".equalsIgnoreCase(c.getContentEncoding()))input=new GZIPInputStream(input);
                try(InputStream in=input;ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] b=new byte[16384];int n;
                    while((n=in.read(b))!=-1){if(out.size()+n>limit)throw new IOException("Catalogue trop volumineux.");out.write(b,0,n);}return out.toByteArray();
                }
            }finally{c.disconnect();}
        }throw new IOException("Trop de redirections.");
    }
    private Object api(JSONObject s,String action,String parameter,String value)throws Exception {
        JSONObject c=s.getJSONObject("credentials");
        Uri.Builder builder=Uri.parse(c.getString("server")+"player_api.php").buildUpon().appendQueryParameter("username",c.getString("username")).appendQueryParameter("password",c.getString("password"));
        if(action!=null)builder.appendQueryParameter("action",action);
        if(parameter!=null)builder.appendQueryParameter(parameter,value);
        return new JSONTokener(new String(download(builder.build().toString(),192*1024*1024),StandardCharsets.UTF_8)).nextValue();
    }
    private JSONObject source(String id)throws Exception {for(int i=0;i<sources.length();i++){JSONObject s=sources.getJSONObject(i);if(s.getString("id").equals(id))return s;}throw new IOException("Source introuvable.");}
    private JSONObject publicItem(JSONObject item)throws Exception {return obj("id",item.getString("id"),"name",item.optString("name"),"category",item.optString("category"),"year",item.optString("year"),"rating",item.optString("rating"),"hasLogo",item.optString("poster").matches("(?i)^https?://.*"),"hasPoster",item.optString("poster").matches("(?i)^https?://.*"),"archive",item.optBoolean("archive",false),"archiveDays",item.optInt("archiveDays",0));}
    private JSONArray categories(JSONArray items)throws Exception {
        TreeMap<String,Integer> groups=new TreeMap<>();for(int i=0;i<items.length();i++){String g=items.getJSONObject(i).optString("category","Autres");groups.put(g,groups.getOrDefault(g,0)+1);}
        JSONArray result=new JSONArray();for(Map.Entry<String,Integer> g:groups.entrySet())result.put(obj("name",g.getKey(),"count",g.getValue()));return result;
    }
    private JSONObject metadata(JSONObject s)throws Exception {
        JSONObject libs=s.getJSONObject("libraries");
        JSONObject m=obj("id",s.getString("id"),"name",s.getString("name"),"type",s.getString("type"),"host",s.optString("host"),"updatedAt",s.optString("updatedAt",""),"channelCount",s.getJSONArray("channels").length(),"movieCount",libs.has("movies")?libs.getJSONArray("movies").length():JSONObject.NULL,"seriesCount",libs.has("series")?libs.getJSONArray("series").length():JSONObject.NULL,"categories",categories(s.getJSONArray("channels")),"warnings",new JSONArray());
        if(s.has("account"))m.put("account",s.getJSONObject("account"));
        return m;
    }
    private HttpURLConnection openConnection(String address)throws Exception {
        String next=http(address);
        for(int hop=0;hop<6;hop++){
            HttpURLConnection c=(HttpURLConnection)new URL(next).openConnection();
            c.setConnectTimeout(15000);c.setReadTimeout(60000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent","ApazPlayer/0.5.1 Android");c.setRequestProperty("Accept-Encoding","gzip");
            int status=c.getResponseCode();
            if(status>=300&&status<400){String location=c.getHeaderField("Location");c.disconnect();if(location==null)throw new IOException("Redirection invalide.");next=http(new URI(next).resolve(location).toString());continue;}
            if(status<200||status>=300){c.disconnect();throw new IOException("Le fournisseur a refusé la connexion (HTTP "+status+").");}
            return c;
        }throw new IOException("Trop de redirections.");
    }
    private static String readJsonScalar(JsonReader reader)throws IOException {
        JsonToken t=reader.peek();
        if(t==JsonToken.NULL){reader.nextNull();return "";}
        if(t==JsonToken.BOOLEAN)return String.valueOf(reader.nextBoolean());
        if(t==JsonToken.NUMBER||t==JsonToken.STRING)return reader.nextString();
        reader.skipValue();
        return "";
    }
    private JSONArray xtreamRows(JSONObject s,String kind)throws Exception {
        String action=kind.equals("channels")?"get_live_streams":kind.equals("movies")?"get_vod_streams":"get_series";
        String idField=kind.equals("series")?"series_id":"stream_id";
        String posterField=kind.equals("series")?"cover":"stream_icon";
        Map<String,String> groups=new HashMap<>();
        try{
            Object list=api(s,kind.equals("channels")?"get_live_categories":kind.equals("movies")?"get_vod_categories":"get_series_categories",null,null);
            if(list instanceof JSONArray)for(int i=0;i<((JSONArray)list).length();i++){
                JSONObject g=((JSONArray)list).optJSONObject(i);
                if(g!=null)groups.put(g.optString("category_id"),g.optString("category_name","Autres"));
            }
        }catch(Exception ignored){}
        JSONObject c=s.getJSONObject("credentials");
        Uri.Builder builder=Uri.parse(c.getString("server")+"player_api.php").buildUpon()
            .appendQueryParameter("username",c.getString("username"))
            .appendQueryParameter("password",c.getString("password"))
            .appendQueryParameter("action",action);
        HttpURLConnection conn=openConnection(builder.build().toString());
        JSONArray result=new JSONArray();
        Set<String> seen=new HashSet<>();
        try{
            InputStream raw=conn.getInputStream();
            if("gzip".equalsIgnoreCase(conn.getContentEncoding()))raw=new GZIPInputStream(raw);
            try(JsonReader reader=new JsonReader(new BufferedReader(new InputStreamReader(raw,StandardCharsets.UTF_8),16384))){
                reader.setLenient(true);
                if(reader.peek()!=JsonToken.BEGIN_ARRAY)throw new IOException("Catalogue invalide fourni par le serveur.");
                reader.beginArray();
                String sourceId=s.getString("id");
                while(reader.hasNext()){
                    if(reader.peek()!=JsonToken.BEGIN_OBJECT){reader.skipValue();continue;}
                    reader.beginObject();
                    String provider="",name="Sans titre",catId="",year="",rating="",poster="",ext="mp4",addedStr="0";
                    boolean arch=false;int archDays=0;
                    while(reader.hasNext()){
                        String field=reader.nextName();
                        if(field.equals(idField))provider=readJsonScalar(reader);
                        else if(field.equals("name"))name=readJsonScalar(reader);
                        else if(field.equals("category_id"))catId=readJsonScalar(reader);
                        else if(field.equals("year")||field.equals("releaseDate")||field.equals("release_date")){String v=readJsonScalar(reader);if(year.isEmpty()&&!v.isEmpty())year=v;}
                        else if(field.equals("rating"))rating=readJsonScalar(reader);
                        else if(field.equals(posterField))poster=readJsonScalar(reader);
                        else if(field.equals("container_extension"))ext=readJsonScalar(reader);
                        else if(field.equals("added")||field.equals("last_modified")){String v=readJsonScalar(reader);if("0".equals(addedStr)&&!v.isEmpty())addedStr=v;}
                        else if(field.equals("tv_archive")){String v=readJsonScalar(reader);arch="1".equals(v)||"true".equalsIgnoreCase(v);}
                        else if(field.equals("tv_archive_duration")){try{archDays=Integer.parseInt(readJsonScalar(reader));}catch(Exception ignored){}}
                        else reader.skipValue();
                    }
                    reader.endObject();
                    if(provider.isEmpty()||!seen.add(provider))continue;
                    if(result.length()>=300000)throw new IOException("Catalogue trop volumineux.");
                    long addedVal=0;try{addedVal=Long.parseLong(addedStr.replaceAll("\\..*",""));}catch(Exception ignored){}
                    result.put(obj("id",hash(sourceId+"\0"+kind+"\0"+provider),"providerId",provider,"name",name.isEmpty()?"Sans titre":name,"category",groups.getOrDefault(catId,"Autres"),"year",year,"rating",rating,"poster",poster,"extension",ext.isEmpty()?"mp4":ext,"added",addedVal,"archive",arch,"archiveDays",archDays));
                }
                reader.endArray();
            }
        }finally{
            conn.disconnect();
        }
        return result;
    }
    static JSONArray parseM3u(String text,String base,String sourceId)throws Exception {
        text=text.replace("\uFEFF","");
        if(!text.replace("\uFEFF","").replaceFirst("^\\s+","").startsWith("#EXTM3U")||text.contains("#EXT-X-TARGETDURATION"))throw new IOException("Ce fichier n’est pas un catalogue M3U valide.");
        JSONArray items=new JSONArray();Set<String> seen=new HashSet<>();String name="",group="Autres",logo="";
        Pattern logos=Pattern.compile("tvg-logo=\"([^\"]*)\"",Pattern.CASE_INSENSITIVE);
        Pattern groups=Pattern.compile("group-title=\"([^\"]*)\"",Pattern.CASE_INSENSITIVE);
        for(String raw:text.split("\\r?\\n")){
            String line=raw.trim();
            if(line.startsWith("#EXTINF:")){
                boolean quoted=false;int comma=-1;for(int i=0;i<line.length();i++){char c=line.charAt(i);if(c=='\"')quoted=!quoted;else if(c==','&&!quoted){comma=i;break;}}
                name=comma>=0?line.substring(comma+1).trim():"Sans titre";Matcher m=groups.matcher(line);group=m.find()?m.group(1):"Autres";Matcher l=logos.matcher(line);logo=l.find()?l.group(1):"";
            }else if(line.startsWith("#EXTGRP:"))group=line.substring(8).trim();
            else if(!line.isEmpty()&&!line.startsWith("#")){
                String url;try{url=http(base.isEmpty()?line:new URI(base).resolve(line).toString());}catch(Exception ignored){continue;}
                if(seen.add(url))items.put(obj("id",hash(sourceId+"\0"+url),"name",name.isEmpty()?"Sans titre":name,"category",group,"poster",logo,"url",url));
                name="";group="Autres";logo="";if(items.length()>300000)throw new IOException("Trop d’entrées M3U.");
            }
        }if(items.length()==0)throw new IOException("Aucune vidéo HTTP/HTTPS trouvée.");return items;
    }
    private JSONObject importSource(JSONObject p,String id)throws Exception {
        JSONObject s=obj("id",id,"name",p.optString("name","Ma source").trim(),"type",p.optString("type"),"updatedAt",java.time.Instant.now().toString(),"libraries",new JSONObject());
        if(s.getString("name").isEmpty())throw new IOException("Donnez un nom à la source.");
        if(s.getString("type").equals("xtream")){
            String server=http(p.getString("server")).replaceAll("(?:player_api|panel_api|get)\\.php.*$","");if(!server.endsWith("/"))server+="/";
            s.put("credentials",obj("server",server,"username",p.getString("username"),"password",p.getString("password")));s.put("host",new URI(server).getHost());
            Object raw=api(s,null,null,null);JSONObject user=raw instanceof JSONObject?((JSONObject)raw).optJSONObject("user_info"):null;
            if(user==null||!user.optString("auth").equals("1")||!user.optString("status","Active").equalsIgnoreCase("Active"))throw new IOException("Compte refusé, expiré ou inactif.");
            String exp=user.optString("exp_date","");
            if(exp.matches("\\d+")&&Long.parseLong(exp)>0)s.put("account",obj("status","Actif","expiresAt",Long.parseLong(exp)));
            s.put("channels",xtreamRows(s,"channels"));
        }else if(s.getString("type").equals("m3u")){
            String url=p.optString("url");String text=p.has("text")?p.getString("text"):new String(download(url,64*1024*1024),StandardCharsets.UTF_8);
            s.put("credentials",obj("url",url,"text",url.isEmpty()?text:""));s.put("host",url.isEmpty()?"Fichier M3U du téléphone":new URI(http(url)).getHost());s.put("channels",parseM3u(text,url,id));
        }else throw new IOException("Type de source inconnu.");
        return s;
    }
    private JSONArray library(JSONObject s,String kind)throws Exception {
        if(kind.equals("channels"))return s.getJSONArray("channels");
        if(!kind.equals("movies")&&!kind.equals("series"))throw new IOException("Catalogue inconnu.");
        if(!s.getString("type").equals("xtream"))throw new IOException("Les rubriques Films et Séries nécessitent un compte Xtream. Les entrées M3U sont dans Direct.");
        JSONObject libs=s.getJSONObject("libraries");if(!libs.has(kind)){libs.put(kind,xtreamRows(s,kind));entryIndex.remove(s.getString("id")+":"+kind);save();}return libs.getJSONArray(kind);
    }
    private JSONObject entry(JSONObject s,String kind,String id)throws Exception {
        String key=s.getString("id")+":"+kind;JSONArray items=library(s,kind);
        Map<String,JSONObject> map=entryIndex.get(key);
        if(map==null||map.size()!=items.length()){
            map=new HashMap<>(items.length()*4/3+1);
            for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);map.put(item.getString("id"),item);}
            entryIndex.put(key,map);
        }
        JSONObject found=map.get(id);if(found!=null)return found;
        throw new IOException("Contenu introuvable.");
    }
    private JSONObject rawDetail(JSONObject s,String kind,JSONObject item)throws Exception {
        String key=s.getString("id")+kind+item.getString("id");JSONObject data=details.get(key);
        if(data==null){Object raw=api(s,kind.equals("movies")?"get_vod_info":"get_series_info",kind.equals("movies")?"vod_id":"series_id",item.getString("providerId"));if(!(raw instanceof JSONObject))throw new IOException("Fiche indisponible.");data=(JSONObject)raw;if(details.size()>30){details.clear();guides.clear();}details.put(key,data);}return data;
    }
    private JSONObject detail(JSONObject s,String kind,JSONObject item)throws Exception {
        JSONObject raw=rawDetail(s,kind,item),info=raw.optJSONObject("info");if(info==null)info=new JSONObject();
        JSONArray seasons=new JSONArray();JSONObject episodes=raw.optJSONObject("episodes");
        if(kind.equals("series")&&episodes!=null){
            List<String> numbers=new ArrayList<>();episodes.keys().forEachRemaining(numbers::add);numbers.sort(Comparator.comparingInt(NativeRepository::number));
            for(String season:numbers){JSONArray rows=episodes.optJSONArray(season),out=new JSONArray();if(rows==null)continue;
                for(int i=0;i<rows.length();i++){JSONObject e=rows.optJSONObject(i);if(e==null||!e.has("id"))continue;JSONObject ei=e.optJSONObject("info");if(ei==null)ei=new JSONObject();out.put(obj("id",hash(item.getString("id")+"\0"+e.getString("id")),"number",e.optString("episode_num",String.valueOf(i+1)),"title",e.optString("title","Épisode "+(i+1)),"duration",ei.optString("duration"),"plot",ei.optString("plot")));}
                seasons.put(obj("number",season,"episodes",out));
            }
        }
        return obj("item",publicItem(item),"plot",info.optString("plot",info.optString("description")),"genre",info.optString("genre"),"cast",info.optString("cast",info.optString("actors")),"director",info.optString("director"),"duration",info.optString("duration"),"seasons",seasons);
    }
    private static int number(String s){try{return Integer.parseInt(s);}catch(Exception ignored){return Integer.MAX_VALUE;}}
    private static boolean matchesQuality(String name,String quality){
        if(quality==null||quality.isEmpty())return true;
        String low=name==null?"":name.toLowerCase(Locale.ROOT);
        boolean is4k=low.matches(".*\\b(4k|uhd|2160p?|8k)\\b.*");
        boolean isFhd=low.matches(".*\\b(fhd|full\\s*hd|1080p?)\\b.*");
        boolean isHdr=low.matches(".*\\b(hdr|dolby\\s*vision|dv)\\b.*");
        boolean isHevc=low.matches(".*\\b(hevc|h\\.?\\s*265|x265)\\b.*");
        boolean isRaw=low.matches(".*\\braw\\b.*");
        boolean isHd=low.matches(".*\\b(hd|720p?)\\b.*")&&!is4k&&!isFhd;
        switch(quality){
            case "4k": return is4k;
            case "fhd": return isFhd;
            case "hdr": return isHdr;
            case "hd": return isHd;
            case "hevc": return isHevc;
            case "raw": return isRaw;
            case "sd": return low.matches(".*\\b(sd|480p?|576p?|low)\\b.*")||!(is4k||isFhd||isHdr||isHd||isHevc||isRaw);
            default: return true;
        }
    }
    private static final Map<String, java.util.regex.Pattern> LANG_PATTERNS = new HashMap<>();
    static {
        LANG_PATTERNS.put("fr", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:fr|fre|fra|vf|vff|vfq|vfi|vostfr|french|francais|français|truefrench|multi)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("de", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:de|deu|ger|german|deutsch|at|ch)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("en", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:en|eng|english|uk|us|usa)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("es", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:es|esp|spa|spanish|espanol|español|castellano|latino)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("pt", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:pt|por|br|brazil|brasil|portugues|português)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("it", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:it|ita|italian|italiano)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("nl", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:nl|nld|dutch|nederlands)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("ar", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:ar|ara|arabic|arabe|bein|osn|mbc)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("tr", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:tr|tur|turkish|turk)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("pl", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:pl|pol|polish|polski)(?:$|[\\s|:/\\-\\]\\)])"));
        LANG_PATTERNS.put("ru", java.util.regex.Pattern.compile("(?i)(?:^|[\\s|:/\\-\\[\\(])(?:ru|rus|russian)(?:$|[\\s|:/\\-\\]\\)])"));
    }
    private static boolean matchesLang(String text,String lang){
        if(lang==null||lang.isEmpty())return true;
        java.util.regex.Pattern p=LANG_PATTERNS.get(lang);
        return p==null||p.matcher(text==null?"":text).find();
    }
    private static int is8kRank(JSONObject item){String n=item.optString("name",""),c=item.optString("category","");return(n.matches("(?i).*\\b8k\\b.*")||c.matches("(?i).*\\b8k\\b.*"))?1:0;}
    synchronized JSONObject call(String address,String method,JSONObject p)throws Exception {
        Uri uri=Uri.parse(address);List<String> path=uri.getPathSegments();
        if(path.size()==2&&path.get(0).equals("api")&&path.get(1).equals("license")&&method.equals("GET")){
            syncLicenseSourceCounts(false);
            return license.status();
        }
        if(path.size()==3&&path.get(0).equals("api")&&path.get(1).equals("license")&&path.get(2).equals("refresh")&&method.equals("POST")){
            syncLicenseSourceCounts(false);
            String reqLang=p!=null?p.optString("lang",""):"";
            String reqReason=p!=null?p.optString("reason","refresh"):"refresh";
            JSONObject lic=license.refresh(reqLang.isEmpty()?null:reqLang, reqReason);
            int synced=0;
            if(p!=null&&p.optBoolean("sync_playlists",false)&&lic.optBoolean("usable",false)){
                JSONArray remote=license.fetchRemotePlaylists();
                for(int i=0;i<remote.length();i++){
                    JSONObject r=remote.optJSONObject(i);if(r==null)continue;
                    try{
                        String rType=r.optString("type","");
                        JSONObject sp=new JSONObject();sp.put("name",r.optString("name","Playlist distante"));sp.put("type",rType);
                        if("m3u".equals(rType))sp.put("url",r.optString("url",""));
                        else if("xtream".equals(rType)){sp.put("server",r.optString("server",""));sp.put("username",r.optString("username",""));sp.put("password",r.optString("password",""));}
                        else continue;
                        String syncId=canonicalSourceId(sp);
                        String existingId=null;
                        for(int j=0;j<sources.length();j++){JSONObject ex=sources.getJSONObject(j);if(ex.optString("id").equals(syncId)||(ex.optString("name").equals(sp.optString("name"))&&ex.optString("type").equals(rType))){existingId=ex.getString("id");break;}}
                        JSONObject imported=importSource(sp,existingId!=null?existingId:syncId);
                        if(existingId!=null){for(int j=0;j<sources.length();j++)if(sources.getJSONObject(j).getString("id").equals(existingId)){sources.put(j,imported);break;}}
                        else sources.put(imported);
                        save();synced++;
                    }catch(Exception ignored){}
                }
                if(synced>0)syncLicenseSourceCounts(true);
            }
            return obj("license",lic,"synced_playlists",synced);
        }
        if(path.size()==2&&path.get(1).equals("sources")){
            if(method.equals("GET")){JSONArray out=new JSONArray();for(int i=0;i<sources.length();i++)out.put(metadata(sources.getJSONObject(i)));return obj("sources",out,"storage","android-keystore");}
            if(!method.equals("POST"))throw new IOException("Action invalide.");
            JSONObject imported=importSource(p,canonicalSourceId(p));sources.put(imported);try{save();}catch(Exception e){sources.remove(sources.length()-1);throw e;}syncLicenseSourceCounts(true);return obj("source",metadata(imported));
        }
        if(path.size()<4||!path.get(0).equals("api")||!path.get(1).equals("sources"))throw new IOException("Action inconnue.");
        JSONObject s=source(path.get(2));String kind=path.get(3);
        if(kind.equals("remove")&&method.equals("POST")){for(int i=0;i<sources.length();i++)if(sources.getJSONObject(i).getString("id").equals(s.getString("id"))){JSONObject old=sources.getJSONObject(i);sources.remove(i);try{save();}catch(Exception e){sources.put(old);throw e;}break;}details.clear();guides.clear();entryIndex.clear();syncLicenseSourceCounts(true);return obj("removed",true);}
        if(kind.equals("refresh")&&method.equals("POST")){
            JSONObject input=new JSONObject(s.getJSONObject("credentials").toString());input.put("name",s.getString("name"));input.put("type",s.getString("type"));if(input.optString("url").isEmpty()&&!input.optString("text").isEmpty())input.put("text",input.getString("text"));else input.remove("text");
            JSONObject fresh=importSource(input,s.getString("id"));for(int i=0;i<sources.length();i++)if(sources.getJSONObject(i)==s){sources.put(i,fresh);try{save();}catch(Exception e){sources.put(i,s);throw e;}break;}details.clear();guides.clear();entryIndex.clear();return obj("source",metadata(fresh));
        }
        if(kind.equals("epg")&&path.size()==5&&path.get(4).equals("batch")&&method.equals("POST")){
            JSONObject outMap=new JSONObject();
            JSONArray ids=p!=null?p.optJSONArray("ids"):null;
            if(ids!=null)for(int i=0;i<Math.min(ids.length(),20);i++){try{String cid=ids.optString(i,"");if(cid.isEmpty())continue;JSONObject g=guide(s,entry(s,"channels",cid));outMap.put(cid,obj("now",g.opt("now"),"next",g.opt("next")));}catch(Exception ignored){}}
            return obj("items",outMap);
        }
        if(!method.equals("GET"))throw new IOException("Action invalide.");
        if(path.size()==6&&kind.equals("channels")&&path.get(5).equals("epg"))return guide(s,entry(s,kind,path.get(4)));
        if(path.size()==5)return detail(s,kind,entry(s,kind,path.get(4)));
        JSONArray all=library(s,kind);String q=norm(Optional.ofNullable(uri.getQueryParameter("q")).orElse("")),category=Optional.ofNullable(uri.getQueryParameter("category")).orElse(""),quality=Optional.ofNullable(uri.getQueryParameter("quality")).orElse("").trim().toLowerCase(Locale.ROOT),lang=Optional.ofNullable(uri.getQueryParameter("lang")).orElse("").trim().toLowerCase(Locale.ROOT);List<JSONObject> filtered=new ArrayList<>();
        for(int i=0;i<all.length();i++){JSONObject item=all.getJSONObject(i);String qText=kind.equals("channels")?item.optString("name"):(item.optString("name")+" "+item.optString("category"));if(norm(item.optString("name")).contains(q)&&(category.isEmpty()||item.optString("category").equals(category))&&matchesQuality(qText,quality)&&matchesLang(qText,lang))filtered.add(item);}
        String sort=uri.getQueryParameter("sort");if("name".equals(sort))filtered.sort(Comparator.comparing(i->norm(i.optString("name"))));else if("added".equals(sort))filtered.sort(Comparator.comparingLong((JSONObject i)->i.optLong("added",0)).reversed());else if("year".equals(sort))filtered.sort(Comparator.comparing((JSONObject i)->i.optString("year")).reversed());
        if((kind.equals("movies")||kind.equals("series"))&&!q.contains("8k")&&!norm(category).contains("8k")){filtered.sort(Comparator.comparingInt(NativeRepository::is8kRank));}
        int size=kind.equals("channels")?50:36,page=Math.min(Math.max(1,number(Optional.ofNullable(uri.getQueryParameter("page")).orElse("1"))),Math.max(1,(filtered.size()+size-1)/size));JSONArray out=new JSONArray();
        for(int i=(page-1)*size;i<Math.min(filtered.size(),page*size);i++)out.put(publicItem(filtered.get(i)));
        return obj("items",out,"total",filtered.size(),"catalogueTotal",all.length(),"page",page,"pageSize",size,"categories",categories(all),"warning","");
    }
    private final LinkedHashMap<String,JSONObject> guides=new LinkedHashMap<>();
    private static String epgText(String value){try{String decoded=new String(android.util.Base64.decode(value,android.util.Base64.DEFAULT),StandardCharsets.UTF_8);if(decoded.isEmpty()||decoded.indexOf('\uFFFD')>=0)return value;for(char c:decoded.toCharArray())if(Character.isISOControl(c)&&c!=10&&c!=13&&c!=9)return value;return decoded;}catch(Exception ignored){return value;}}
    private JSONObject guide(JSONObject s,JSONObject channel)throws Exception{
        String key=s.getString("id")+":"+channel.getString("id");JSONObject cached=guides.get(key);long now=System.currentTimeMillis()/1000;
        if(cached!=null&&cached.optLong("expires")>now)return cached;
        int archiveDays=channel.optBoolean("archive",false)?channel.optInt("archiveDays",0):0;
        JSONObject result=obj("channel",channel.optString("name"),"available",false,"now",JSONObject.NULL,"next",JSONObject.NULL,"archive",archiveDays>0,"archiveDays",archiveDays,"catchup",new JSONArray(),"message","Le fournisseur ne fournit pas de guide pour cette chaîne.","expires",now+120);
        if(s.optString("type").equals("xtream")&&!channel.optString("providerId").isEmpty()){
            Object raw=api(s,"get_short_epg","stream_id",channel.getString("providerId"));JSONArray rows=raw instanceof JSONObject?((JSONObject)raw).optJSONArray("epg_listings"):null;List<JSONObject> programs=new ArrayList<>();
            if(rows!=null)for(int i=0;i<rows.length();i++){JSONObject row=rows.optJSONObject(i);if(row==null)continue;long start=row.optLong("start_timestamp"),end=row.optLong("stop_timestamp",row.optLong("end_timestamp"));if(start<=0||end<=start)continue;programs.add(obj("start",start,"end",end,"title",epgText(row.optString("title")),"description",epgText(row.optString("description"))));}
            programs.sort(Comparator.comparingLong(p->p.optLong("start")));JSONObject current=null,next=null;
            for(JSONObject p:programs)if(p.optLong("start")<=now&&p.optLong("end")>now){current=p;break;}
            for(JSONObject p:programs)if(p.optLong("start")>=(current==null?now:current.optLong("end"))){next=p;break;}
            JSONArray catchupArr=new JSONArray();
            if(archiveDays>0){
                try{
                    Object fullRaw=api(s,"get_simple_data_table","stream_id",channel.getString("providerId"));
                    JSONArray fullRows=fullRaw instanceof JSONObject?((JSONObject)fullRaw).optJSONArray("epg_listings"):null;
                    long cutoff=now-(long)archiveDays*86400L;List<JSONObject> past=new ArrayList<>();
                    if(fullRows!=null)for(int i=0;i<fullRows.length();i++){JSONObject row=fullRows.optJSONObject(i);if(row==null)continue;long start=row.optLong("start_timestamp"),end=row.optLong("stop_timestamp",row.optLong("end_timestamp"));if(start<=0||end<=start||end>now||start<cutoff)continue;past.add(obj("start",start,"end",end,"title",epgText(row.optString("title")),"description",epgText(row.optString("description"))));}
                    past.sort(Comparator.comparingLong((JSONObject p)->p.optLong("start")).reversed());
                    for(int i=0;i<Math.min(past.size(),12);i++)catchupArr.put(past.get(i));
                }catch(Exception ignored){}
            }
            result.put("now",current==null?JSONObject.NULL:current);result.put("next",next==null?JSONObject.NULL:next);result.put("catchup",catchupArr);result.put("available",current!=null||next!=null||catchupArr.length()>0);
        }
        guides.put(key,result);while(guides.size()>100)guides.remove(guides.keySet().iterator().next());return result;
    }
    synchronized String poster(String source,String kind,String id)throws Exception{return http(entry(source(source),kind,id).getString("poster"));}
    synchronized JSONObject resolve(JSONObject p)throws Exception {
        JSONObject s=source(p.getString("source"));String kind=p.getString("kind");JSONObject item=entry(s,kind,p.getString("id"));String title=item.getString("name");boolean live=kind.equals("channels");
        if(s.getString("type").equals("m3u"))return obj("url",http(item.getString("url")),"title",title,"live",live);
        String provider=item.getString("providerId"),ext=live?"ts":item.optString("extension","mp4");
        JSONObject catchup=live?p.optJSONObject("catchup"):null;
        if(catchup!=null&&catchup.optLong("start",0)>0){
            long startTs=catchup.optLong("start");int durMin=Math.max(1,Math.min(720,catchup.optInt("durationMin",60)));
            java.text.SimpleDateFormat sdf=new java.text.SimpleDateFormat("yyyy-MM-dd:HH-mm",Locale.ROOT);sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
            String startFmt=sdf.format(new Date(startTs*1000L));
            JSONObject c=s.getJSONObject("credentials");
            String url=c.getString("server")+"timeshift/"+Uri.encode(c.getString("username"))+"/"+Uri.encode(c.getString("password"))+"/"+durMin+"/"+startFmt+"/"+Uri.encode(provider+".ts");
            String ct=catchup.optString("title","");
            return obj("url",http(url),"title",title+(ct.isEmpty()?" (Replay)":" — "+ct),"live",false);
        }
        if(!live){JSONObject raw=rawDetail(s,kind,item);if(kind.equals("movies")){JSONObject movie=raw.optJSONObject("movie_data");if(movie!=null)ext=movie.optString("container_extension",ext);}else{
                JSONObject all=raw.optJSONObject("episodes");JSONObject match=null;
                if(all!=null){Iterator<String> names=all.keys();while(names.hasNext()&&match==null){JSONArray rows=all.optJSONArray(names.next());if(rows==null)continue;for(int i=0;i<rows.length();i++){JSONObject e=rows.optJSONObject(i);if(e!=null&&hash(item.getString("id")+"\0"+e.optString("id")).equals(p.optString("episode"))){match=e;break;}}}}
                if(match==null)throw new IOException("Épisode introuvable.");provider=match.getString("id");ext=match.optString("container_extension","mp4");title+=" — "+match.optString("title","Épisode");
            }}
        if(!ext.matches("[A-Za-z0-9]{1,10}"))ext="mp4";
        JSONObject c=s.getJSONObject("credentials");String url=c.getString("server")+(live?"live/":kind.equals("movies")?"movie/":"series/")+Uri.encode(c.getString("username"))+"/"+Uri.encode(c.getString("password"))+"/"+Uri.encode(provider+"."+ext);
        return obj("url",http(url),"title",title,"live",live);
    }
}
