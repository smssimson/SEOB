"""Real Android WebView startup and navigation, reconnecting CDP after each page."""
import subprocess,time,json,urllib.request,websocket
PKG="com.sarch.fieldwork"
def adb(*args):return subprocess.check_output(["adb",*args],text=True,timeout=20).strip()
# Reuse the debugger connection within the same WebView, and reconnect only
# when navigation invalidates it. A single transient CDP timeout is not a UI failure.
forwarded_pid=None
ws=None
seq=0
def disconnect():
    global ws
    if ws is not None:
        try:ws.close(timeout=0.2)
        except Exception:pass
    ws=None
def connect():
    global forwarded_pid
    pid=adb("shell","pidof",PKG).split()[0]
    if pid!=forwarded_pid:
        adb("forward","tcp:9222","localabstract:webview_devtools_remote_"+pid)
        forwarded_pid=pid
    with urllib.request.urlopen("http://127.0.0.1:9222/json",timeout=10) as response:
        pages=json.loads(response.read())
    page=next(p for p in pages if p.get("webSocketDebuggerUrl") and p.get("type")=="page")
    return websocket.create_connection(page["webSocketDebuggerUrl"],timeout=12,suppress_origin=True)
def evaljs(expr):
    global seq,ws
    seq+=1
    try:
        if ws is None:ws=connect()
        ws.send(json.dumps({"id":seq,"method":"Runtime.evaluate","params":{"expression":expr,"returnByValue":True,"awaitPromise":False}}))
        while True:
            r=json.loads(ws.recv())
            if r.get("id")==seq:
                assert "error" not in r,r
                assert "exceptionDetails" not in r.get("result",{}),r
                return r["result"]["result"].get("value")
    except Exception:
        disconnect()
        raise
def wait(expr,seconds=75):
    end=time.monotonic()+seconds
    last=None
    while time.monotonic()<end:
        try:
            if evaljs(expr):return
        except Exception as e:
            last=e
            try:
                if adb("get-state")!="device":raise RuntimeError("Android emulator disconnected")
            except (subprocess.SubprocessError,RuntimeError) as disconnected:
                raise RuntimeError("Android emulator disconnected during WebView test") from disconnected
        time.sleep(1.5)
    raise AssertionError("WebView failed: "+expr+" | "+str(last))
def navigate(expr):
    # These test-only actions are idempotent; ensure delivery on a live CDP target.
    wait("(()=>{setTimeout(()=>{"+expr+"},500);return true})()",seconds=40)
    time.sleep(2)
adb("logcat","-c")
adb("shell","am","start","-W","-n",PKG+"/com.sarch.fieldwork.MainActivity")
home="document.readyState!=='loading' && document.querySelectorAll('.module').length===4 && !!window.SARCHNative?.enabled && document.querySelector('.module').getBoundingClientRect().width>0"
wait(home)
# DOM readiness can precede Android's asynchronous overlay callback.
deadline=time.monotonic()+55
while time.monotonic()<deadline:
    try:
        if "HOME_READY" in adb("logcat","-d","-s","SARCH:I","*:S"):break
    except subprocess.TimeoutExpired:
        pass
    time.sleep(1)
else:
    # Keep the real readiness gate. Capture diagnostics without assuming DOM readiness
    # proves that the native overlay was dismissed.
    print("SARCH native logs:",adb("logcat","-d","-s","SARCH:V","*:S"),flush=True)
    try:
        adb("shell","uiautomator","dump","/sdcard/sarch-startup-qa.xml")
        print("Native UI:",adb("shell","cat","/sdcard/sarch-startup-qa.xml")[:12000],flush=True)
    except Exception as e:
        print("Native UI diagnostic unavailable:",type(e).__name__,flush=True)
    raise AssertionError("Native startup overlay did not clear")
print("Android home rendered with native bridge",flush=True)
wait("window.Capacitor.isPluginAvailable('SarchGallery')")
navigate("window.Capacitor.Plugins.SarchGallery.hasPhoto({token:'00000000-0000-0000-0000-000000000000'}).then(x=>window.__galleryHas=x.linked)")
wait("window.__galleryHas===false")
navigate("window.Capacitor.Plugins.SarchGallery.deletePhoto({token:'00000000-0000-0000-0000-000000000000'}).then(x=>window.__galleryDelete=x.deleted)")
wait("window.__galleryDelete===false")
print("Unlinked gallery deletion is rejected",flush=True)
# Verify real native plugin path with a fresh, unauthenticated install: no browser opens.
navigate("location.hash='#report'")
wait("document.getElementById('rpMyboxFacility')?.getBoundingClientRect().width>0 && !!document.getElementById('rpNativeWorkspace')")
wait("window.Capacitor.isPluginAvailable('SarchMybox')")
navigate("window.Capacitor.Plugins.SarchMybox.fileCapabilities().then(x=>window.__myboxFileCap=x.version).catch(()=>window.__myboxFileCap=-1)")
wait("window.__myboxFileCap===1")
navigate("window.Capacitor.Plugins.SarchMybox.renderFile({ticket:'invalid',page:1}).then(()=>window.__myboxInvalidTicket='unexpected').catch(e=>window.__myboxInvalidTicket=e.code)")
wait("window.__myboxInvalidTicket==='FILE_EXPIRED'")
navigate("document.getElementById('rpMyboxConstruction').click()")
wait("!document.getElementById('rpNativeWorkspace').hidden && document.getElementById('rpNativeWorkspaceStatus').textContent.includes('로그인')")
wait("location.hash==='#report' && location.hostname==='localhost'")
wait("Array.from(document.querySelectorAll('#rpNativeWorkspace button')).some(b=>!b.hidden && b.textContent==='회사 계정 인증')")
print("Native MYBOX region view and authentication-required state passed without external navigation",flush=True)
# Verify Android resolves the actual OAuth URI to the isolated callback activity.
resolved=adb("shell","cmd","package","resolve-activity","--brief","-a","android.intent.action.VIEW","-c","android.intent.category.BROWSABLE","-d","com.sarch.fieldwork://auth/oauth2redirect?state=ci-test","-p",PKG)
assert "MyboxCallbackActivity" in resolved,resolved
print("OAuth callback URI resolves to native receiver",flush=True)
navigate("location.hash='#field'")
wait(home)
for module in ("survey","drawing","schmidt","tilt"):
    selector=".module[href*='"+module+"']"
    wait("!!document.querySelector("+json.dumps(selector)+")")
    navigate("document.querySelector("+json.dumps(selector)+").click()")
    wait("location.pathname.includes('/"+module+"/') && document.readyState!=='loading' && !!window.SARCHNative?.enabled && document.body.innerText.length>30")
    print("Android module ready:",module,flush=True)
    navigate("location.href='/SEOB/index.html'")
    wait(home)
disconnect()
assert "FATAL EXCEPTION" not in adb("logcat","-d","-s","AndroidRuntime:E")
adb("shell","am","force-stop",PKG)
print("Android emulator: home + all 4 modules passed",flush=True)
