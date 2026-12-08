package com.sarch.fieldwork;

import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

@CapacitorPlugin(name="SarchMybox")
public class SarchMybox extends Plugin {
    static final String ORIGIN="https://sarch-mybox.smssimson.workers.dev";
    static final String ISSUER="https://shy-term-6787.cloudflareaccess.com";
    static final String REDIRECT=ORIGIN+"/oauth/android-return";
    static final String CALLBACK_SCHEME="com.sarch.fieldwork";
    static final String KEY="sarch_mybox_oauth_v1";
    static final String PATH="/cdn-cgi/access/oauth/";
    private static final ExecutorService io=Executors.newSingleThreadExecutor();
    private static final SecureRandom random=new SecureRandom();
    private static final java.util.concurrent.atomic.AtomicReference<Uri> callback=new java.util.concurrent.atomic.AtomicReference<>();
    static boolean captureCallback(Uri u){
        if(u==null||!u.isHierarchical()||!CALLBACK_SCHEME.equals(u.getScheme())||!"auth".equals(u.getEncodedAuthority())||!"/oauth2redirect".equals(u.getEncodedPath())||u.getFragment()!=null)return false;
        if(u.getQueryParameters("state").size()!=1||u.getQueryParameters("code").size()>1||u.getQueryParameters("error").size()>1)return false;
        callback.set(u);return true;
    }
    private static volatile String lastAuthStage="";
    private static class PendingLogin extends IOException {}
    private static class OAuthStage extends IOException {
        final String stage;
        OAuthStage(String s){super(s);stage=s;}
    }
    private static class HttpFailure extends IOException {
        final int code; HttpFailure(int c){super("HTTP "+c);code=c;}
    }
    private static class AuthRequired extends IOException {}
    private SharedPreferences prefs(){return getContext().getSharedPreferences(KEY,0);}
    private SecretKey key() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
        if(!store.containsAlias(KEY)){
            KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
              .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
              .setKeySize(256).build());g.generateKey();
        }
        return (SecretKey)store.getKey(KEY,null);
    }
    private JSONObject read() throws Exception {
        String raw=prefs().getString("encrypted","");
        if(raw.isEmpty())return new JSONObject();
        String[] p=raw.split(":",-1);if(p.length!=2)throw new IOException("session format");
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(p[0],Base64.NO_WRAP)));
        return new JSONObject(new String(c.doFinal(Base64.decode(p[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));
    }
    private void save(JSONObject data) throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
        String raw=Base64.encodeToString(c.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(c.doFinal(data.toString().getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
        if(!prefs().edit().putString("encrypted",raw).commit())throw new IOException("session storage");
    }
    private static String b64(byte[] bytes){return Base64.encodeToString(bytes,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP);}
    private static String nonce(){byte[] b=new byte[32];random.nextBytes(b);return b64(b);}
    private static String form(String... kv) {
        StringBuilder s=new StringBuilder();
        for(int i=0;i<kv.length;i+=2){if(i>0)s.append('&');s.append(Uri.encode(kv[i])).append('=').append(Uri.encode(kv[i+1]));}
        return s.toString();
    }
    private static JSONObject request(String url,String method,String type,String body,String bearer) throws Exception {
        URL u=new URL(url);
        if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||u.getPort()!=-1||
          !(url.startsWith(ISSUER+"/")||url.startsWith(ORIGIN+"/")))throw new IOException("unapproved origin");
        HttpsURLConnection c=(HttpsURLConnection)u.openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(20000);
        c.setRequestMethod(method);c.setRequestProperty("Accept","application/json");c.setRequestProperty("Cache-Control","no-store");
        if(bearer!=null)c.setRequestProperty("Authorization","Bearer "+bearer);
        try{
            if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type",type);try(OutputStream out=c.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}}
            int status=c.getResponseCode();if(status<200||status>=300)throw new HttpFailure(status);
            String mime=c.getContentType();if(mime==null||!mime.toLowerCase(java.util.Locale.ROOT).contains("application/json"))throw new IOException("non JSON response");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>2*1024*1024)throw new IOException("response too large");out.write(b,0,n);}
                return new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
            }
        }finally{c.disconnect();}
    }
    private static JSONObject token(String... fields)throws Exception{return request(ISSUER+PATH+"token","POST","application/x-www-form-urlencoded",form(fields),null);}
    private void acceptToken(JSONObject data,JSONObject tok)throws Exception{
        String access=tok.getString("access_token");long life=tok.getLong("expires_in");
        if(access.isEmpty()||life<=0||life>86400||!"bearer".equalsIgnoreCase(tok.optString("token_type")))throw new IOException("token format");
        String resource=tok.optString("resource",ORIGIN);
        if(!(resource.equals(ORIGIN)||resource.equals(ORIGIN+"/")))throw new IOException("resource");
        data.put("access",access);data.put("until",System.currentTimeMillis()+life*1000);
        if(tok.has("refresh_token"))data.put("refresh",tok.getString("refresh_token"));
        data.remove("state");data.remove("verifier");data.remove("pendingAt");save(data);lastAuthStage="";
    }
    private void consumeCallback(JSONObject data)throws Exception{
        Uri u=callback.getAndSet(null);
        if(u==null){
            if(!lastAuthStage.isEmpty()&&data.optString("access").isEmpty())throw new OAuthStage(lastAuthStage);
            if(!data.optString("state").isEmpty()&&System.currentTimeMillis()-data.optLong("pendingAt")<10*60*1000)throw new PendingLogin();
            return;
        }
        String expected=data.optString("state"),actual=u.getQueryParameter("state");
        if(expected.isEmpty()||!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),actual.getBytes(StandardCharsets.UTF_8))||System.currentTimeMillis()-data.optLong("pendingAt")>10*60*1000)throw new OAuthStage("CALLBACK_STATE");
        String code=u.getQueryParameter("code"),verifier=data.optString("verifier");
        data.remove("state");data.remove("verifier");data.remove("pendingAt");save(data);
        if(code==null||code.isEmpty()||verifier.isEmpty()||u.getQueryParameter("error")!=null)throw new OAuthStage("CALLBACK_DENIED");
        try{
            acceptToken(data,token("grant_type","authorization_code","client_id",data.getString("client"),"code",code,"redirect_uri",REDIRECT,"code_verifier",verifier,"resource",ORIGIN));
        }catch(HttpFailure e){throw new OAuthStage("TOKEN_HTTP_"+e.code);}
         catch(Exception e){throw new OAuthStage("TOKEN_RESPONSE");}
    }
    private void refresh(JSONObject data)throws Exception{
        String r=data.optString("refresh");if(r.isEmpty())throw new AuthRequired();
        try{acceptToken(data,token("grant_type","refresh_token","client_id",data.getString("client"),"refresh_token",r,"resource",ORIGIN));}
        catch(HttpFailure e){if(e.code==400||e.code==401){data.remove("access");data.remove("refresh");data.remove("until");save(data);throw new AuthRequired();}throw e;}
    }
    private void fail(PluginCall call,Exception e){
        if(e instanceof PendingLogin)call.reject("브라우저 인증 복귀를 기다리고 있습니다.","AUTH_PENDING");
        else if(e instanceof OAuthStage){lastAuthStage=((OAuthStage)e).stage;call.reject("인증 단계 오류",lastAuthStage);}
        else if(e instanceof AuthRequired)call.reject("로그인이 필요합니다.","AUTH_REQUIRED");
        else if(e instanceof HttpFailure)call.reject("MYBOX 요청 실패 (HTTP "+((HttpFailure)e).code+")","HTTP_"+((HttpFailure)e).code);
        else call.reject("MYBOX 연결을 확인해 주세요.","CONNECTION");
    }
    @PluginMethod public void login(PluginCall call){
        io.execute(()->{try{
            JSONObject data=read();lastAuthStage="";try{consumeCallback(data);}catch(PendingLogin ignored){}catch(OAuthStage expired){data.remove("state");data.remove("verifier");data.remove("pendingAt");save(data);}
            if(data.optLong("until")>System.currentTimeMillis()+30000){call.resolve();return;}
            if(!data.optString("refresh").isEmpty()){try{refresh(data);call.resolve();return;}catch(AuthRequired ignored){}}
            if(data.optString("client").isEmpty()){
                JSONObject registration=new JSONObject().put("client_name","S:ARCH Android")
                  .put("redirect_uris",new JSONArray().put(REDIRECT)).put("token_endpoint_auth_method","none")
                  .put("grant_types",new JSONArray().put("authorization_code").put("refresh_token"))
                  .put("response_types",new JSONArray().put("code")).put("resource",ORIGIN);
                JSONObject reg=request(ISSUER+PATH+"registration","POST","application/json",registration.toString(),null);
                if(!"none".equals(reg.optString("token_endpoint_auth_method")))throw new IOException("public client required");
                data.put("client",reg.getString("client_id"));
            }
            String verifier,challenge;
            do{verifier=nonce();challenge=b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));}while(!Character.isLetterOrDigit(challenge.charAt(0)));
            String state="P"+nonce();data.put("state",state).put("verifier",verifier).put("pendingAt",System.currentTimeMillis());save(data);
            String uri=ISSUER+PATH+"authorization?"+form("client_id",data.getString("client"),"redirect_uri",REDIRECT,"response_type","code","code_challenge",challenge,"code_challenge_method","S256","resource",ORIGIN,"state",state);
            getActivity().runOnUiThread(()->{try{
                Intent browser=new Intent(Intent.ACTION_VIEW,Uri.parse(uri));browser.addCategory(Intent.CATEGORY_BROWSABLE);
                // Prefer Chrome when installed; otherwise use the configured browser.
                try{getActivity().startActivity(new Intent(browser).setPackage("com.android.chrome"));}
                catch(android.content.ActivityNotFoundException unavailable){getActivity().startActivity(browser);}
                call.resolve();
            }catch(Exception e){fail(call,e);}});
        }catch(Exception e){fail(call,e);}});
    }
    @PluginMethod public void list(PluginCall call){
        io.execute(()->{try{
            String law=call.getString("law","");
            JSONArray path=call.getArray("path");
            if(!("facility".equals(law)||"construction".equals(law))||path==null||path.length()>20)throw new IOException("invalid scope");
            java.util.HashSet<String> seen=new java.util.HashSet<>();
            for(int i=0;i<path.length();i++){
                Object part=path.get(i);
                if(!(part instanceof String)||((String)part).isEmpty()||((String)part).length()>512||!seen.add((String)part))throw new IOException("invalid path");
            }
            JSONObject data=read();consumeCallback(data);
            if(data.optLong("until")<=System.currentTimeMillis()+30000||data.optString("access").isEmpty())refresh(data);
            String url=ORIGIN+"/api/workspace?"+form("law",law,"path",path.toString());
            JSONObject result;
            try{result=request(url,"GET",null,null,data.getString("access"));}
            catch(HttpFailure e){
                if(e.code!=401)throw new OAuthStage("API_HTTP_"+e.code);
                refresh(data);
                try{result=request(url,"GET",null,null,data.getString("access"));}
                catch(HttpFailure again){throw new OAuthStage("API_HTTP_"+again.code);}
            }
            if(result.optInt("protocol")!=2||!law.equals(result.optString("law"))||result.optJSONArray("path")==null||!path.toString().equals(result.getJSONArray("path").toString())||!result.optBoolean("readOnly")||result.optJSONArray("items")==null)throw new OAuthStage("WORKSPACE_PROTOCOL");
            // Only scoped list data crosses the WebView bridge. OAuth secrets stay native.
            call.resolve(new JSObject().put("protocol",2).put("law",law).put("path",path).put("readOnly",true).put("items",result.getJSONArray("items")));
        }catch(Exception e){fail(call,e);}});
    }
    // Read-only private cache. Only rendered page images cross the bridge.
    private static final long FILE_LIMIT=50L*1024*1024;
    private File previewFile=null;
    private String previewTicket="",previewMime="";
    private int previewPages=0;
    private long previewUntil=0;
    private static class FileFailure extends IOException {final String code;FileFailure(String c){super(c);code=c;}}
    private void fileFail(PluginCall call,Exception e){if(e instanceof FileFailure)call.reject("MYBOX 파일을 열 수 없습니다.",((FileFailure)e).code);else fail(call,e);}
    private void clearPreview(){if(previewFile!=null)previewFile.delete();previewFile=null;previewTicket="";previewMime="";previewPages=0;previewUntil=0;}
    private File previewDir()throws IOException{File d=new File(getContext().getCacheDir(),"sarch_mybox_preview");if(!d.isDirectory()&&!d.mkdirs())throw new IOException("preview storage");return d;}
    private static boolean validPath(JSONArray path)throws JSONException{
        if(path==null||path.length()>20)return false;java.util.HashSet<String> seen=new java.util.HashSet<>();
        for(int i=0;i<path.length();i++){Object x=path.get(i);if(!(x instanceof String)||((String)x).isEmpty()||((String)x).length()>512||!seen.add((String)x))return false;}return true;
    }
    private String downloadPreview(String url,String bearer,File file)throws Exception{
        if(!url.startsWith(ORIGIN+"/api/file?"))throw new FileFailure("FILE_TYPE");
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setRequestMethod("GET");
        c.setRequestProperty("Authorization","Bearer "+bearer);c.setRequestProperty("Cache-Control","no-store");
        c.setRequestProperty("Accept","application/pdf,image/jpeg,image/png");
        try{int status=c.getResponseCode();if(status!=200)throw new HttpFailure(status);
            String mime=c.getContentType();if(mime==null)throw new FileFailure("FILE_TYPE");mime=mime.split(";")[0].trim().toLowerCase(java.util.Locale.ROOT);
            if(!("application/pdf".equals(mime)||"image/jpeg".equals(mime)||"image/png".equals(mime)))throw new FileFailure("FILE_TYPE");
            long total=0;try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(file)){byte[] bytes=new byte[32768];int n;while((n=in.read(bytes))!=-1){total+=n;if(total>FILE_LIMIT)throw new FileFailure("FILE_LIMIT");out.write(bytes,0,n);}}
            if(total==0)throw new FileFailure("FILE_TYPE");return mime;
        }finally{c.disconnect();}
    }
    private int inspectPreview(File file,String mime)throws Exception{
        if("application/pdf".equals(mime)){
            try(android.os.ParcelFileDescriptor fd=android.os.ParcelFileDescriptor.open(file,android.os.ParcelFileDescriptor.MODE_READ_ONLY);
                android.graphics.pdf.PdfRenderer pdf=new android.graphics.pdf.PdfRenderer(fd)){int count=pdf.getPageCount();if(count<1||count>10000)throw new FileFailure("FILE_TYPE");return count;}
        }
        android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();opts.inJustDecodeBounds=true;android.graphics.BitmapFactory.decodeFile(file.getAbsolutePath(),opts);
        if(opts.outWidth<1||opts.outHeight<1||opts.outWidth>100000||opts.outHeight>100000||!mime.equals(opts.outMimeType))throw new FileFailure("FILE_TYPE");return 1;
    }
    @PluginMethod public void fileCapabilities(PluginCall call){call.resolve(new JSObject().put("version",1));}
    @PluginMethod public void openFile(PluginCall call){io.execute(()->{File temp=null;try{
        String law=call.getString("law",""),id=call.getString("fileId","");JSONArray path=call.getArray("path");
        if(!("facility".equals(law)||"construction".equals(law))||!validPath(path)||id.isEmpty()||id.length()>512)throw new FileFailure("FILE_TYPE");
        JSONObject data=read();consumeCallback(data);if(data.optLong("until")<=System.currentTimeMillis()+30000||data.optString("access").isEmpty())refresh(data);
        clearPreview();File dir=previewDir();File[] stale=dir.listFiles();if(stale!=null)for(File f:stale)if(f.isFile()&&f.getName().startsWith("preview-"))f.delete();
        temp=File.createTempFile("preview-",".bin",dir);String url=ORIGIN+"/api/file?"+form("law",law,"path",path.toString(),"file",id);String mime;
        try{mime=downloadPreview(url,data.getString("access"),temp);}catch(HttpFailure e){if(e.code!=401)throw new FileFailure("FILE_HTTP_"+e.code);refresh(data);try{mime=downloadPreview(url,data.getString("access"),temp);}catch(HttpFailure again){throw new FileFailure("FILE_HTTP_"+again.code);}}
        int pages=inspectPreview(temp,mime);previewFile=temp;temp=null;previewMime=mime;previewPages=pages;previewTicket=nonce();previewUntil=android.os.SystemClock.elapsedRealtime()+30*60*1000L;
        call.resolve(new JSObject().put("ticket",previewTicket).put("pages",pages));
    }catch(Exception e){fileFail(call,e);}finally{if(temp!=null)temp.delete();}});}
    private void checkTicket(String ticket)throws FileFailure{if(previewFile==null||!previewFile.isFile()||ticket.isEmpty()||!previewTicket.equals(ticket)||android.os.SystemClock.elapsedRealtime()>previewUntil){if(previewFile!=null&&android.os.SystemClock.elapsedRealtime()>previewUntil)clearPreview();throw new FileFailure("FILE_EXPIRED");}}
    private android.graphics.Bitmap renderPreview(int n)throws Exception{
        if("application/pdf".equals(previewMime)){
            try(android.os.ParcelFileDescriptor fd=android.os.ParcelFileDescriptor.open(previewFile,android.os.ParcelFileDescriptor.MODE_READ_ONLY);
                android.graphics.pdf.PdfRenderer pdf=new android.graphics.pdf.PdfRenderer(fd);
                android.graphics.pdf.PdfRenderer.Page p=pdf.openPage(n-1)){
                float scale=Math.min(2200f/Math.max(p.getWidth(),p.getHeight()),4f);
                int w=Math.max(1,Math.round(p.getWidth()*scale)),h=Math.max(1,Math.round(p.getHeight()*scale));
                android.graphics.Bitmap bm=android.graphics.Bitmap.createBitmap(w,h,android.graphics.Bitmap.Config.ARGB_8888);bm.eraseColor(android.graphics.Color.WHITE);
                android.graphics.Matrix matrix=new android.graphics.Matrix();matrix.setScale(scale,scale);p.render(bm,null,matrix,android.graphics.pdf.PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);return bm;
            }
        }
        android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();opts.inJustDecodeBounds=true;android.graphics.BitmapFactory.decodeFile(previewFile.getAbsolutePath(),opts);
        int sample=1;while(Math.max(opts.outWidth,opts.outHeight)/sample>2200)sample*=2;opts.inJustDecodeBounds=false;opts.inSampleSize=sample;
        android.graphics.Bitmap bm=android.graphics.BitmapFactory.decodeFile(previewFile.getAbsolutePath(),opts);if(bm==null)throw new FileFailure("FILE_TYPE");
        if(bm.hasAlpha()){android.graphics.Bitmap white=android.graphics.Bitmap.createBitmap(bm.getWidth(),bm.getHeight(),android.graphics.Bitmap.Config.ARGB_8888);android.graphics.Canvas canvas=new android.graphics.Canvas(white);canvas.drawColor(android.graphics.Color.WHITE);canvas.drawBitmap(bm,0,0,null);bm.recycle();bm=white;}return bm;
    }
    @PluginMethod public void renderFile(PluginCall call){io.execute(()->{android.graphics.Bitmap bm=null;try{
        checkTicket(call.getString("ticket",""));int n=call.getInt("page",0);if(n<1||n>previewPages)throw new FileFailure("FILE_TYPE");
        bm=renderPreview(n);ByteArrayOutputStream out=new ByteArrayOutputStream();int quality=88;
        do{out.reset();if(!bm.compress(android.graphics.Bitmap.CompressFormat.JPEG,quality,out))throw new FileFailure("FILE_TYPE");quality-=12;}while(out.size()>2*1024*1024&&quality>=40);
        if(out.size()>2*1024*1024)throw new FileFailure("FILE_LIMIT");
        call.resolve(new JSObject().put("page",n).put("image","data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)));
    }catch(Exception e){fileFail(call,e);}finally{if(bm!=null)bm.recycle();}});}
    @PluginMethod public void closeFile(PluginCall call){io.execute(()->{if(!previewTicket.isEmpty()&&previewTicket.equals(call.getString("ticket","")))clearPreview();call.resolve();});}

}
