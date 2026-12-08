# MYBOX PC companion release notes

## Companion v5 (2026-12-07)

- Independent Windows companion release; public app v268 routes are unchanged.
- Existing v4 folder and draft API operations are preserved.
- Installs the companion into the current user's local application-data directory, including when setup is launched from a network share.
- Validates the selected storage root before storing a token using Windows current-user DPAPI. No credential is included in the public repository.
- Starts hidden on Windows user login via a per-user Startup shortcut; manual connection management supports starting, stopping, token replacement and removal of automatic startup and local credentials.
- The connection binds only to 127.0.0.1:8767. No LAN exposure, firewall opening, or administrator privilege is required by design. A shared service for tablets and other employees remains future work.
- Existing cloud files are not deleted or overwritten by installation or local disconnection.
- Static package and JavaScript checks passed; actual Windows startup, DPAPI, automatic login startup and MYBOX integration need user-side validation. The private configuration and distribution archive are not committed to the public repository.
- Browser QA: wait for the report route to become visible before asserting MYBOX entry visibility, to avoid a hashchange timing race.

## App v274 (2026-12-07)
- Added optional private HTTPS companion routing in report dashboard, restricted to Tailscale DNS names. Desktop loopback remains default; mobile/native blocks loopback and opens setup instead. Only endpoint origin is persisted per device. All law/region/site and recent routes remain unchanged.
- Proposed deployment: approved private tailnet, Windows companion stays bound to 127.0.0.1:8767, Tailscale Serve proxies it via private HTTPS. Do not enable Funnel or public port forwarding. Company admin must authorize access and restrict the tailnet to approved staff/devices. No token in client code.
- Actual Windows companion source/private v6 package not accessible in this session; proxy compatibility, host/origin checks, credentials, concurrency, actual MYBOX writes and company network enrollment not verified. No server or credential changes performed. Automated client routing checks use a fictitious endpoint only.

## App v275 (2026-12-07)
- Supersedes v274 private-network routing with the user-confirmed centralized Cloudflare Worker URL: https://sarch-mybox.smssimson.workers.dev. All dashboard, law, quick and recent links use this origin. Removed Tailscale address setup UI; no per-device setup or local tokens. Existing local data, report drafts, four field modules and native startup compatibility retained.
- External top-level browser navigation preserves Cloudflare cookie authentication; no token injection, no iframe, no bypass. Cloudflare Access global session duration must be set in the account dashboard (one month maximum) and valid global sessions automatically renew application tokens on access. GitHub deploy has no permission to edit Access account policy. Actual tablet browser handoff and authentication remain to be verified. MYBOX remains read-only; write/quick-create functionality is not verified and is not enabled in this release.


## S:ARCH v276 native browser compatibility (2026-12-08)
- Native APK with a registered Capacitor Browser plugin opens the fixed central MYBOX origin in an app-presented system browser (Android Custom Tabs). Existing auth remains top-level. All dashboard links including recent work use the same guarded handler. No credentials, iframe, bypass, or new data paths.
- If the installed APK lacks the native Browser plugin, existing external-browser links remain functional; if opening fails, the next deliberate tap uses the existing secure fallback. Web/PWA links are unchanged. Actual installed v229 plugin registration and device behavior are not verified; a native APK build with Browser registered may still be required. Do not uninstall or clear user data. Existing Cloudflare Access and ENABLE_WRITES=false unchanged.

## S:ARCH v278 web homepage APK download (2026-12-08)
- Keep existing PWA share app install and add an adjacent Android APK download anchor to the existing v229 release (native binary, with normal production web-only update feed). Remove both install/download controls from native bundle. No change to MYBOX preview branch, authentication, source data or installed APK signatures. Preview v277 is not distributed through this button. Existing release is a test-signed binary; do not uninstall an existing application or force replacement if Android rejects signature compatibility.

## v281 native workspace integration (2026-12-08)
- Real v280 isolated APK authentication and folder navigation confirmed by user; deeper listing omitted by fixed-depth filtering. Native UI now supports mixed files and folders, full ancestor path and back navigation, capped at 20 levels. Production web UI activates native mode only when SarchMybox plugin exists; original v229 APK without plugin retains its authenticated browser fallback. Cloudflare Worker v281 must be deployed manually; old protocol retained. No original APK replacement: old signing key unavailable, so native in-place upgrade blocked until key recovery or verified backup/migration. Existing APK download remains v229. Server/browser and native APK verification tracked separately. No user data or credentials committed.
