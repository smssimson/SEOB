"""Configure explicit APK target without changing any field data or web assets."""
import os, pathlib, re, json
root=pathlib.Path(__file__).resolve().parent
mode=os.environ.get("SARCH_NATIVE_MODE","upgrade")
assert mode in ("upgrade","migration")
version=json.loads((root.parent/"version.json").read_text())["version"]
assert version==282
if mode=="migration":
    for name in ("android/SarchMybox.java","permissions.py","android-smoke.py"):
        path=root/name
        s=path.read_text()
        if name.endswith("SarchMybox.java"):
            s=s.replace('CALLBACK_SCHEME="com.sarch.fieldwork"','CALLBACK_SCHEME="com.sarch.fieldwork.next"').replace('String state="P"+nonce()','String state="N"+nonce()')
        elif name=="permissions.py":
            s=s.replace('}scheme":"com.sarch.fieldwork"','}scheme":"com.sarch.fieldwork.next"').replace('el.text="S:ARCH"','el.text="S:ARCH 새 앱"')
        else:
            s=s.replace('PKG="com.sarch.fieldwork"','PKG="com.sarch.fieldwork.next"').replace('com.sarch.fieldwork://auth','com.sarch.fieldwork.next://auth')
        path.write_text(s)
    assert 'CALLBACK_SCHEME="com.sarch.fieldwork.next"' in (root/"android/SarchMybox.java").read_text()
    assert '}scheme":"com.sarch.fieldwork.next"' in (root/"permissions.py").read_text()
    assert 'String state="N"+nonce()' in (root/"android/SarchMybox.java").read_text()
print("Native target:",mode,version)
