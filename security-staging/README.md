# S:ARCH protected distribution staging
This is an isolated migration candidate, not the production MYBOX Worker.
The isolated sarch-secure workers.dev hostname is enabled for the owner-confirmed Worker-level Access policy (all traffic). Preview URLs remain disabled. No custom routes are declared.
Build from repository root:
```
python3 tools/prepare-runtime-site.py . security-staging/dist/SEOB
```
The static candidate keeps /SEOB/ paths. Owner screenshots confirmed the empty Worker requires login and permits the authorized owner. Recheck all-traffic Access before and after every first deployment. Configure the Workers Builds root as security-staging, build command as python3 ../tools/prepare-runtime-site.py .. dist/SEOB, and deployment as npx wrangler deploy --config wrangler.jsonc. Disable non-production builds.
Do not enable a public bypass, anonymous preview, or a service token embedded in client code.
Test unauthenticated denial on every hostname and representative asset URL,
then verify approved-user access and four-module behavior.
This stage does not move device data or switch native web updates.
Browser localStorage, IndexedDB and service-worker registrations are origin-specific.
Keep the old URL and APK update feed until existing devices have verified export/import
and a separately signed, authenticated update path has been proven.
No secrets, staff email addresses, real reports, or user data belong in Git.
No claim of anti-reverse-engineering: browser-delivered code is accessible to authorized clients.
