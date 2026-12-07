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
