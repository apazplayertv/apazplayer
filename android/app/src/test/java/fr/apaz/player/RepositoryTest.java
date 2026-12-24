package fr.apaz.player;
import android.content.Context;
import android.net.Uri;
import org.json.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import java.net.*;
import java.nio.file.Files;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import java.io.*;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class) @Config(sdk=28)
public class RepositoryTest {
    private static final String USER="test user&",PASSWORD="test p&ss+#";
    private static final class Fixture implements AutoCloseable {
        final ServerSocket socket=new ServerSocket(0,8,InetAddress.getByName("127.0.0.1"));
        volatile boolean running=true;
        Fixture()throws Exception{Thread thread=new Thread(()->{while(running){try(Socket peer=socket.accept()){
            BufferedReader reader=new BufferedReader(new InputStreamReader(peer.getInputStream(),StandardCharsets.UTF_8));String first=reader.readLine();if(first==null)continue;
            String line;while((line=reader.readLine())!=null&&!line.isEmpty()){}
            URI request=new URI(first.split(" ")[1]);
                Map<String,String> q=new HashMap<>();for(String part:request.getRawQuery().split("&")){String[] bits=part.split("=",2);q.put(bits[0],URLDecoder.decode(bits.length>1?bits[1]:"","UTF-8"));}
                Object value;
                if(!USER.equals(q.get("username"))||!PASSWORD.equals(q.get("password")))value=new JSONObject("{\"user_info\":{\"auth\":0}}");
                else switch(q.getOrDefault("action","")){
                    case "get_short_epg":long now=System.currentTimeMillis()/1000;value=NativeRepository.obj("epg_listings",new JSONArray().put(NativeRepository.obj("title",java.util.Base64.getEncoder().encodeToString("Journal du soir".getBytes(StandardCharsets.UTF_8)),"description","Programme de contrôle","start_timestamp",now-300,"stop_timestamp",now+900)).put(NativeRepository.obj("title","À suivre","start_timestamp",now+900,"stop_timestamp",now+1800)));break;
                    case "get_live_categories":case "get_vod_categories":case "get_series_categories":value=new JSONArray("[{\"category_id\":1,\"category_name\":\"Infos, France\"}]");break;
                    case "get_live_streams":value=new JSONArray("[{\"stream_id\":10,\"name\":\"Chaîne été\",\"category_id\":1}]");break;
                    case "get_vod_streams":JSONArray movies=new JSONArray();for(int i=0;i<40;i++)movies.put(new JSONObject().put("stream_id",i).put("name","Film été "+i).put("category_id",1).put("container_extension","mp4"));value=movies;break;
                    case "get_series":value=new JSONArray("[{\"series_id\":20,\"name\":\"Série été\",\"category_id\":1}]");break;
                    case "get_vod_info":value=new JSONObject("{\"info\":{\"plot\":\"Synopsis\"},\"movie_data\":{\"container_extension\":\"mkv\"}}");break;
                    case "get_series_info":value=new JSONObject("{\"info\":{\"plot\":\"Synopsis série\"},\"episodes\":{\"2\":[{\"id\":6,\"title\":\"Episode 2\",\"episode_num\":1}],\"1\":[{\"id\":5,\"title\":\"Episode 1\",\"episode_num\":1,\"container_extension\":\"mp4\"}]}}");break;
                    default:value=new JSONObject("{\"user_info\":{\"auth\":1,\"status\":\"Active\"}}");
                }
                byte[] bytes=value.toString().getBytes(StandardCharsets.UTF_8);OutputStream out=peer.getOutputStream();out.write(("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: "+bytes.length+"\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));out.write(bytes);out.flush();
            }catch(Exception ignored){}}});thread.setDaemon(true);thread.start();}
        int port(){return socket.getLocalPort();}
        public void close()throws IOException{running=false;socket.close();}
    }
    @Test public void importPaginateResolveAndEncryptedReloadWithoutPc()throws Exception {
        Fixture server=new Fixture();Context context=RuntimeEnvironment.getApplication();SecretKey key=KeyGenerator.getInstance("AES").generateKey();
        try{
            NativeRepository repo=new NativeRepository(context,key);
            JSONObject input=NativeRepository.obj("type","xtream","name","Mon téléphone","server","http://127.0.0.1:"+server.port(),"username",USER,"password",PASSWORD);
            JSONObject source=repo.call("/api/sources","POST",input).getJSONObject("source");String prefix="/api/sources/"+source.getString("id");
            assertEquals(1,source.getInt("channelCount"));assertFalse(source.toString().contains(PASSWORD));
            JSONObject channel=repo.call(prefix+"/channels","GET",new JSONObject()).getJSONArray("items").getJSONObject(0);
            JSONObject guide=repo.call(prefix+"/channels/"+channel.getString("id")+"/epg","GET",new JSONObject());
            assertTrue(guide.getBoolean("available"));assertEquals("Journal du soir",guide.getJSONObject("now").getString("title"));assertEquals("À suivre",guide.getJSONObject("next").getString("title"));assertFalse(guide.toString().contains(PASSWORD));
            assertEquals(guide.toString(),repo.call(prefix+"/channels/"+channel.getString("id")+"/epg","GET",new JSONObject()).toString());
            JSONObject movies=repo.call(prefix+"/movies?page=2&q=ete","GET",new JSONObject());assertEquals(40,movies.getInt("total"));assertEquals(4,movies.getJSONArray("items").length());
            JSONObject movie=movies.getJSONArray("items").getJSONObject(0);JSONObject resolved=repo.resolve(NativeRepository.obj("source",source.getString("id"),"kind","movies","id",movie.getString("id")));
            assertEquals(PASSWORD,Uri.parse(resolved.getString("url")).getPathSegments().get(2));assertTrue(resolved.getString("url").endsWith(".mkv"));
            JSONObject series=repo.call(prefix+"/series","GET",new JSONObject()).getJSONArray("items").getJSONObject(0);
            JSONObject detail=repo.call(prefix+"/series/"+series.getString("id"),"GET",new JSONObject());JSONArray seasons=detail.getJSONArray("seasons");assertEquals("1",seasons.getJSONObject(0).getString("number"));
            String episode=seasons.getJSONObject(0).getJSONArray("episodes").getJSONObject(0).getString("id");JSONObject stream=repo.resolve(NativeRepository.obj("source",source.getString("id"),"kind","series","id",series.getString("id"),"episode",episode));assertTrue(stream.getString("url").endsWith("5.mp4"));
            byte[] encrypted=Files.readAllBytes(context.getFileStreamPath("catalogue.enc").toPath());assertFalse(new String(encrypted,StandardCharsets.UTF_8).contains(PASSWORD));
            NativeRepository reloaded=new NativeRepository(context,key);assertEquals(1,reloaded.call("/api/sources","GET",new JSONObject()).getJSONArray("sources").length());
            try{new NativeRepository(context,KeyGenerator.getInstance("AES").generateKey());fail();}catch(javax.crypto.AEADBadTagException expected){}
            assertArrayEquals(encrypted,Files.readAllBytes(context.getFileStreamPath("catalogue.enc").toPath()));
            input.put("password","wrong");try{repo.call("/api/sources","POST",input);fail();}catch(java.io.IOException expected){}
            assertEquals(1,repo.call("/api/sources","GET",new JSONObject()).getJSONArray("sources").length());
            repo.call(prefix+"/remove","POST",new JSONObject());assertEquals(0,repo.call("/api/sources","GET",new JSONObject()).getJSONArray("sources").length());
        }finally{server.close();}
    }
    @Test public void defaultLocalKeyPersistsEncryptedCatalogueAndResetPreservesLicense()throws Exception {
        Fixture server=new Fixture();Context context=RuntimeEnvironment.getApplication();
        NativeRepository.resetLocalSources(context);
        File licenseCache=new File(context.getFilesDir(),"license_cache.json");
        Files.write(licenseCache.toPath(),"{\"usable\":true}".getBytes(StandardCharsets.UTF_8));
        try{
            NativeRepository repo=new NativeRepository(context);
            JSONObject input=NativeRepository.obj("type","xtream","name","Projecteur TV","server","http://127.0.0.1:"+server.port(),"username",USER,"password",PASSWORD);
            repo.call("/api/sources","POST",input);
            File encFile=new File(context.getFilesDir(),"catalogue.enc");
            File keyFile=new File(context.getFilesDir(),"catalogue.key");
            assertTrue(encFile.isFile());
            assertTrue(keyFile.isFile());
            assertEquals(32,keyFile.length());
            assertFalse(new String(Files.readAllBytes(encFile.toPath()),StandardCharsets.UTF_8).contains(PASSWORD));
            NativeRepository reloaded=new NativeRepository(context);
            assertEquals(1,reloaded.call("/api/sources","GET",new JSONObject()).getJSONArray("sources").length());
            NativeRepository.resetLocalSources(context);
            assertFalse(encFile.exists());
            assertFalse(keyFile.exists());
            assertTrue(licenseCache.isFile());
        }finally{
            NativeRepository.resetLocalSources(context);
            licenseCache.delete();
            server.close();
        }
    }
}
