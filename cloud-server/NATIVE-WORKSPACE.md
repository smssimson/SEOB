# APK 내부 MYBOX 화면 (개발 브랜치, 배포 금지)
- 사용자 확정 요구: 지역 보기는 외부 브라우저/Custom Tabs/iframe이 아니라 S:ARCH 앱 자체 화면. 기존 v276 운영 연결은 유지.
- 이 브랜치에 읽기 전용 JSON `GET /api/workspace?law=facility&region=...&site=...` 및 APK 내 자체 목록 UI 초안을 추가. 기존 Access 인증, 이메일 허용 목록, 폴더 범위 검사 그대로 사용. 쓰기, 파일 열기, 보고서 저장은 아직 연결하지 않음.
- 다음 필수 작업: 실제 Android 네이티브 소스에서 SarchMybox 플러그인 구현 및 등록. list({law,region,site})는 고정 HTTPS 서버의 /api/workspace만 호출하고 응답 JSON을 전달한다. Cloudflare Managed OAuth 등 사용자 기반 인증의 공식 지원 여부 및 실제 Worker ctx.access 호환성을 검증한 뒤, OAuth 인증 및 갱신을 네이티브에서 구현하고 토큰은 Android 보안 저장소에서만 관리한다. 초기 인증이 필요할 수 있으나 지역 조회마다 브라우저를 열지 않는다. 공유 서비스 토큰/PAT의 APK 삽입 금지. 인증 실패 시 목록 대신 오류 표시. 
- Cloudflare Worker 배포 권한 및 실제 APK 네이티브 프로젝트 미확보. 운영 Worker 설정은 변경하지 않았으며 main에 병합 금지. 승인된 테스트 계정으로 인증/지역·현장 조회, 기기 회귀 및 기존 자료 유지 검증 후 릴리스 버전 전체 동기화 필요.
- 기존 네이티브 브리지의 서명/패키지명/업데이트 경로를 유지해야 기존 사용자 자료 보호가 가능하다.

## Android OAuth candidate
- Redirect URI: `com.sarch.fieldwork:/oauth2redirect` (one slash after colon; exact match). Team host fixed to the previously shown Cloudflare team. Native plugin uses public dynamic registration, S256 PKCE, state verification, system browser only for interactive authentication, AES-GCM Android Keystore storage, serialized refresh and read-only scoped list calls. No token exposed to the WebView. Actual OAuth discovery/registration, Access ctx.access with bearer credentials, installed-device behavior remain unverified.
- Candidate debug build is not a signed upgrade; do not replace production or uninstall any installed APK. No write operations.

## 2026-12-08 safe side-by-side verification
- Confirmed by user: Cloudflare Managed OAuth discovery, browser login with authorized office NAVER address, production read-only construction list returns real folders. Administrator Gmail is separate. No credentials recorded.
- Preview APK is isolated as com.sarch.fieldwork.myboxpreview, uses existing approved redirect scheme, separate Android app storage, and cannot consume production web update feed. Production APK remains installed. CI compares original release signing certificate with candidate; no replacement unless signing compatibility and backup are verified. Added fresh-install native authentication-required UI smoke test. Actual OAuth login, token refresh, MYBOX reads from APK, and writes remain unverified. No write enablement.

## 2026-12-08 emulator retry
- Run 47989478491 built and uploaded APK, verified isolated package and installed successfully on emulator. Emulator then disconnected before WebView startup confirmation; unbounded diagnostic adb logcat waited for absent device until 30-minute cancellation. Signing certificate comparison confirms original v229 and preview signatures differ; no in-place update or uninstall of original app. Bounded diagnostic commands, disconnect fail-fast, explicit emulator boot/step limits and cold boot configuration added; emulator stability and actual app behavior still require rerun. Production branch unchanged.

## Emulator retry 2
- Run 47993612168: APK build, installation, and real native home startup passed; first subsequent WebView CDP /json query timed out, while adb still reported device connected. No successful MYBOX screen or four-module test yet. Reuse debugger connection, bounded retries for transient CDP queries, test native MYBOX authentication-required state first, retain all four module checks. No production or Cloudflare changes.

## 2026-12-08 overlay readiness and native-only preview
- Production v278 (ddf011bd45ceac1e88f103214fd2675527da4f90) Pages and Browser QA succeeded; user confirmed app installation. Preview run 47995378222 built and installed but DOM-ready check preceded HOME_READY log; overlay closure and subsequent module checks were not proven. Serialize native JS startup probes, use elapsed-time recovery and generation guards; explicitly await the actual native HOME_READY event in smoke test. Native preview intercepts MYBOX links, disallows write actions, uses live Capacitor bridge lookup and reload on app focus. Actual OAuth/refresh and MYBOX list on Galaxy Tab still require user login. Do not replace existing signed APK. Main remains v278. No production server change.

## Real tablet OAuth callback repair (2026-12-08)
- User installed isolated v277 preview, approved OAuth, browser stayed on redirecting screen and app showed generic lookup failure. Browser MYBOX API already verified separately. Exact callback/token failure not confirmed. v279 candidate retains approved redirect URI, routes callback through dedicated Android activity (not WebView), validates state/PKCE, passes resource at token exchange, prefers Chrome, refreshes UI on return and exposes sanitized stage codes. No Cloudflare changes or writes. CI checks manifest and callback resolution. Production v278 unchanged. Debug signatures differ; replacement may require removing ONLY the disposable test app after confirming it contains no work data; never remove production app.
