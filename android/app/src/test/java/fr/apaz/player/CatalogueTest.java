package fr.apaz.player;
import org.junit.Test;
import org.json.JSONArray;
import static org.junit.Assert.*;

public class CatalogueTest {
    @Test public void m3uUnicodeRelativeGroupCommaAndDuplicates()throws Exception {
        String data="\uFEFF#EXTM3U\n#EXTINF:-1 group-title=\"Infos, France\",Chaîne été\nlive/one.ts\n#EXTINF:-1,Duplicate\nlive/one.ts\n#EXTINF:-1,Unsafe\nfile:///private/video.mp4\n";
        JSONArray rows=NativeRepository.parseM3u(data,"https://example.test/base/","source");
        assertEquals(1,rows.length());assertEquals("Chaîne été",rows.getJSONObject(0).getString("name"));assertEquals("Infos, France",rows.getJSONObject(0).getString("category"));assertEquals("https://example.test/base/live/one.ts",rows.getJSONObject(0).getString("url"));
        assertTrue(rows.getJSONObject(0).getString("id").matches("[a-f0-9]{24}"));
    }
    @Test public void rejectsHtmlAndMediaManifest()throws Exception {
        for(String input:new String[]{"<html>Login</html>","#EXTM3U\n#EXT-X-TARGETDURATION:2\nseg.ts"}){
            try{NativeRepository.parseM3u(input,"https://example.test/","source");fail();}catch(java.io.IOException expected){}
        }
    }
    @Test public void rejectsNonHttpAndEmbeddedAuthorityCredentials()throws Exception {
        for(String uri:new String[]{"file:///video.mp4","javascript:alert(1)","https://user:password@example.test/video"}){
            try{NativeRepository.http(uri);fail();}catch(java.io.IOException expected){}
        }
    }
    @Test public void normalizationAndIdIsolation()throws Exception {
        assertEquals("ete",NativeRepository.norm("ÉTÉ"));assertNotEquals(NativeRepository.hash("source1\0one"),NativeRepository.hash("source2\0one"));
    }
}
