# S:ARCH protected distribution staging
This is an isolated migration candidate, not the production MYBOX Worker.
No live routes are declared. workers_dev and preview_urls are disabled intentionally.
Build from repository root:
```
python3 tools/prepare-runtime-site.py . security-staging/dist/SEOB
```
The static candidate keeps /SEOB/ paths. Before enabling ANY hostname,
configure Cloudflare Access on the separate Worker, with an approved-user allow policy.
Do not enable a public bypass, anonymous preview, or a service token embedded in client code.
Test unauthenticated denial on every hostname and representative asset URL,
then verify approved-user access and four-module behavior.
This stage does not move device data or switch native web updates.
Browser localStorage, IndexedDB and service-worker registrations are origin-specific.
Keep the old URL and APK update feed until existing devices have verified export/import
and a separately signed, authenticated update path has been proven.
No secrets, staff email addresses, real reports, or user data belong in Git.
No claim of anti-reverse-engineering: browser-delivered code is accessible to authorized clients.
