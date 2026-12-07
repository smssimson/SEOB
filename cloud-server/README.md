# S:ARCH 중앙 MYBOX 연결 — 1차 개발
2026-12-07. PC/태블릿에 Tailscale 또는 별도 프로그램을 설치하지 않는 방향. 기존 v274 운영 앱과 Windows companion을 그대로 둔다. 이 서버는 별도 배포 대상으로 실제 URL 확정 후 S:ARCH에 하나의 공통 주소를 등록한다. 개인별 서버 주소 입력은 최종 방식에서 제거한다.

## 관리자 설정 (Cloudflare Dashboard, 브라우저만 사용)
1. 회사 소유 Cloudflare 계정의 Workers에서 이 디렉터리(cloud-server)를 연결. 또는 Worker 파일을 배포. 기존 Pages 및 앱은 변경하지 않는다.
2. Cloudflare Zero Trust Access로 Worker의 운영 URL 전체를 보호. 공개 우회 경로 및 preview URL 금지. 인증 방식은 승인된 직원 이메일(OTP 또는 회사 IdP), 직원별 접근 정책으로 제한. Access 정책의 AUD와 팀 도메인을 확인한다.
3. Worker 환경 변수/Secrets에 ACCESS_TEAM_DOMAIN (https://팀.cloudflareaccess.com), ACCESS_AUD, ALLOWED_EMAILS (직원 이메일, 쉼표 구분), MYBOX_PAT (secret), FACILITY_ROOT_ID, CONSTRUCTION_ROOT_ID 등록. 토큰은 채팅, GitHub, 앱, 로그에 넣지 않는다. 폴더 ID는 실제 1.시특법 및 2.건진법 폴더의 API resourceId이며 소유 계정 토큰으로 확인한다. 이 ID는 테스트 폴더를 쓸 경우 해당 이름의 전용 테스트 하위 폴더를 지정한다. 기존 사용자 데이터는 이동하지 않는다.
4. ENABLE_WRITES=false 그대로 인증된 /api/status 및 폴더 목록 확인. 미인증 요청, 승인되지 않은 이메일, 다른 폴더 ID에 대한 거절 확인. 성공하면 테스트 폴더만 쓰기 활성화 후 실제 생성/저장/다운로드, 두 기기 동시 저장 및 재조회 검증. 실제 업무 폴더는 사용자 승인 후 연결.
5. 토큰 유효기간 30/60/90/180일: 만료 전에 관리자 교체 필요. 직원 퇴사 시 Access 정책과 ALLOWED_EMAILS에서 제거. 운영 비용/요청 및 파일 용량 제한 별도 확인.
## 보호 및 제한
- 서버에서 Cloudflare가 인증한 실행 컨텍스트(ctx.access)의 AUD 및 이메일 허용 목록 검사. JWT의 서명·발급자·만료 검증은 Cloudflare Access에 위임하고, 요청 헤더의 사용자 정보는 신뢰하지 않는다. 기본 거부. 모든 요청에서 인증을 확인한다.
- 두 지정 폴더와 지역/현장 직접 하위 구조만 허용. 삭제/이동/원본 덮어쓰기 API 없음.
- 초안 저장은 별도 고유 JSON 파일을 생성하고 isOverwrite=false를 지정한다. 동시 저장은 두 파일 모두 보존; 동일 문서의 실시간 공동 편집, 기존 companion 초안 호환, 전체 양식 생성은 아직 미구현. 다른 쓰기 경로를 통한 경쟁이나 이름 중복은 실제 MYBOX 검증 필요. 저장 성공은 목록에서 실제 파일을 확인한 경우만 표시.
- 실 운영 PAT 및 Cloudflare 계정에 접근 권한이 없으므로 실제 배포/접속은 미확인. 이 코드는 초기 검증용이며 보안/운영 검증 전 기존 자료에 쓰기 금지.
- 공식 문서: https://developers.mybox.naver.com/getting-started ; https://developers.mybox.naver.com/docs/dms_list ; https://developers.mybox.naver.com/docs/files_upload ; https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

## 2026-12-07 인증 오류 대응
- 실제 Worker에서 기존 자체 JWT 서명 검증 오류 발생. 공식 Worker Access 실행 컨텍스트로 전환하며 미인증/다른 AUD/미허용 이메일/신원 조회 실패는 차단한다. 직접 호출되는 Access 보호 Worker 전용으로 사용한다. 기존 ACCESS_TEAM_DOMAIN 시크릿은 유지 가능하지만 현 방식에서 사용하지 않는다. MYBOX 쓰기는 계속 잠금 상태. 실제 로그인은 배포 후 사용자 기기로 검증 필요.
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/

## MYBOX 폴더 ID 확인
- 토큰 등록 후 로그인된 보고서업무 첫 화면의 `MYBOX 폴더 연결 확인` 또는 `/setup/mybox`로 조회한다. MYBOX 공식 폴더 검색 API에서 `1.시특법`, `2.건진법`과 정확히 같은 이름만 반환하며 경로와 ID를 표시한다. 동일명 폴더 자동 선택 금지. 다른 폴더 정보는 화면에 표시하지 않는다. 인증 및 이메일 허용 조건 적용. 두 ID 등록 완료 또는 쓰기 허용 시 해당 기능 차단. 이 기능은 파일을 생성하거나 변경하지 않는다.
- https://developers.mybox.naver.com/docs/search_folders_resources

## MYBOX 연결 오류 진단
- 기본 루트 목록 API를 먼저 읽기 전용으로 검사한 뒤 폴더 검색. Worker fetch를 전역 컨텍스트에 연결된 래퍼로 호출. HTTP 상태, 리디렉션, JSON 파싱, 네트워크 오류 구분. 토큰 및 원본 응답 미표시, 리디렉션 미추적. 실제 연결 결과는 사용자 확인 필요.

## S:ARCH v275 common origin and session policy
- User-confirmed Worker URL https://sarch-mybox.smssimson.workers.dev; report dashboard routes fixed to this origin, no Tailscale or device configuration. Authenticated PC root search and construction region listing confirmed by user. Other folder levels and actual writes unverified. ENABLE_WRITES remains false.
- Cloudflare Access owns cookie renewal: when app session expires and global session remains valid, a new app token is issued automatically if policy allows. Set global duration to one month under Zero Trust > Access controls > Access settings; keep 7-day application session or policy maximum available, disable One Client authentication. No indefinite renewal or app-side credential storage. Account settings cannot be changed from GitHub source. https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/
