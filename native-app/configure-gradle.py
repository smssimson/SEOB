"""Set native version and package; preserve original WebView origin."""
import os,pathlib,re
p=pathlib.Path("android/app/build.gradle")
s=p.read_text()
mode=os.environ.get("SARCH_NATIVE_MODE","upgrade")
assert mode in ("upgrade","migration")
pkg="com.sarch.fieldwork" if mode=="upgrade" else "com.sarch.fieldwork.next"
for pattern,replacement in [(r'\bversionCode\s+\d+','versionCode 290'),(r'\bversionName\s+["\'][^"\']+["\']','versionName "1.0.290"'),(r'\bapplicationId\s+["\'][^"\']+["\']','applicationId "'+pkg+'"')]:
    s,n=re.subn(pattern,replacement,s,count=1)
    assert n==1,pattern
p.write_text(s)
