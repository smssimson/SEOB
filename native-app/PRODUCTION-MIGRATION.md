# S:ARCH v281 production Android transition

This is a gated production candidate branch, not the public web deployment. The original four web modules and existing main version 281 are used unchanged. Native OAuth, read-only nested browsing, camera, gallery and update bridge are carried from the preview. Production callback uses P + random nonce, migration uses N + random nonce; old preview callback routes remain. Cloudflare Worker source and tests are included; live Worker deployment is separate and required before production login. Existing Access identity/allowlist, scope checks and write settings must not be weakened.

## Signing gates
- Upgrade uses original package com.sarch.fieldwork, same WebView origin https://localhost, versionCode 281, and requires the exact v229 signing key in private Actions secret SARCH_ORIGINAL_KEYSTORE_B64. CI signs a non-debuggable candidate and compares APK signing certificates with the existing v229 release. A missing or mismatched key never produces a distributable artifact.
- If original key cannot be recovered, migration uses permanent separate package com.sarch.fieldwork.next, visible name S:ARCH 새 앱, with its own stable private key SARCH_MIGRATION_KEYSTORE_B64. Both build inputs are private base64 keystores with androiddebugkey alias and android password, compatible with prior debug-signing convention; never commit the private key. Preserve encrypted backup of the key outside GitHub. Do not change it for later releases.
- No public release or download link change until signed candidate, server callback, and real-device data migration/upgrade are verified. Test preview is not a replacement for the existing APK.

## Data migration gate (only if original signing key is lost)
1. Keep original APK installed. Export existing data for EACH field module through its existing project backup/export controls; copy the files to independent safe storage. Do not clear app storage or uninstall. Document all sites, floors/drawings, marks, photos, annotations and other module settings; an export may not cover all data.
2. Install separately signed permanent migration candidate alongside original. Import copies into matching modules without touching the originals. Check counts, sample photos, drawing geometry, measurements, exports and reopen after restart. Compare the original and new app. Verify existing themes/settings separately.
3. Verify native MYBOX login and nested folders, normal camera/album, sharing and future web update. Initial interactive login may use a system browser; subsequent folder browsing stays inside the app.
4. Only after real-device verification and user approval promote the permanent replacement APK link. Keep original data and backup for recovery; removing old APK is not a prerequisite.

Missing key recovery, actual Cloudflare deployment, actual APK/device QA and full data migration remain unverified. No user data, keys or access credentials are included.
