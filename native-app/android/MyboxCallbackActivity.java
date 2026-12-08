package com.sarch.fieldwork;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
/** Receive only the exact OAuth callback; state and PKCE are checked by the native plugin. */
public final class MyboxCallbackActivity extends Activity {
 @Override protected void onCreate(Bundle saved){
  super.onCreate(saved);
  Uri uri=getIntent()==null?null:getIntent().getData();
  if(SarchMybox.captureCallback(uri)){
   Intent home=new Intent(this,MainActivity.class);
   home.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
   startActivity(home);
  }
  finish();
 }
}
