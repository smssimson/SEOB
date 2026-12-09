package com.sarch.fieldwork;

import android.content.ContentResolver;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Native gallery links are restricted to exact MediaStore records created by this app. */
@CapacitorPlugin(name="SarchGallery")
public class SarchGallery extends Plugin {
    private static final String PREFS="sarch_gallery_links_v1";
    private static final String TOKEN="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
    private SharedPreferences links(){return getContext().getSharedPreferences(PREFS,0);}
    private Uri uri(String token){
        if(token==null||!token.matches(TOKEN)||Build.VERSION.SDK_INT<29)return null;
        String stored=links().getString(token,null);
        if(stored==null)return null;
        Uri u=Uri.parse(stored);
        if(!"content".equals(u.getScheme())||!"media".equals(u.getAuthority())||u.getPath()==null||
            !u.getPath().matches("/[a-zA-Z0-9_]+/images/media/[0-9]+"))return null;
        return u;
    }
    // 0 absent; 1 exact app-owned capture; -1 unverified or changed. Fail closed.
    private int match(Uri u,String token){
        ContentResolver resolver=getContext().getContentResolver();
        try(Cursor c=resolver.query(u,new String[]{MediaStore.MediaColumns.DISPLAY_NAME,MediaStore.MediaColumns.OWNER_PACKAGE_NAME},null,null,null)){
            if(c==null)return -1;
            if(!c.moveToFirst())return 0;
            String name=c.getString(0),owner=c.getString(1);
            return ("SARCH_"+token+".jpg").equals(name)&&getContext().getPackageName().equals(owner)&&!c.moveToNext()?1:-1;
        }catch(Exception e){return -1;}
    }
    @PluginMethod public void hasPhoto(PluginCall call){
        String token=call.getString("token");
        Uri u=uri(token);
        JSObject result=new JSObject();
        result.put("linked",u!=null&&match(u,token)==1);
        call.resolve(result);
    }
    @PluginMethod public void deletePhoto(PluginCall call){
        String token=call.getString("token");
        Uri u=uri(token);
        boolean deleted=false;
        if(u!=null){
            try{
                int state=match(u,token);
                if(state==0)deleted=true;
                else if(state==1)deleted=getContext().getContentResolver().delete(u,null,null)==1;
                if(deleted)links().edit().remove(token).apply();
            }catch(Exception ignored){deleted=false;}
        }
        JSObject result=new JSObject();
        result.put("deleted",deleted);
        call.resolve(result);
    }
}
