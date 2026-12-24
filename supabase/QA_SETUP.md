# DELTA QA 활성화 (관리자 1회 설정)
현재 저장소는 프론트엔드와 QA 실행 코드를 배포할 수 있지만, Supabase에 직접 관리자 접근하지 못하면 계정과 제보함은 아직 활성화되지 않는다.

1. Supabase SQL Editor에서 `supabase/migrations/20261224_delta_qa.sql`을 검토한 다음 실행한다. 기존 훈련/대회 원본을 수정하지 않으며 새 제보 테이블의 읽기는 `is_admin()`인 로그인 사용자로 제한한다. 일반 승인 회원은 제보만, QA 계정은 자동 제보도 가능하다. 비로그인 HUB 이용자는 로그인 후 제보해야 한다.
2. 로컬 터미널 환경 변수로 `DELTA_QA_URL`, `DELTA_QA_SERVICE_ROLE_KEY`, `DELTA_QA_PUBLIC_KEY`, `DELTA_QA_PASSWORD`를 설정한다. 최소 24자의 새로운 무작위 QA 전용 비밀번호를 사용한다. service-role key는 로컬에서만 사용하고 GitHub, 브라우저 코드, 채팅에는 절대 저장하지 않는다.
3. `node scripts/provision_qa.mjs` 실행. 예약 도메인의 가상 계정 5개를 서버 관리자 API로 이메일 발송 없이 생성·승인한다. 이미 등록된 QA roster는 계정 ID와 전용 관리자 metadata를 확인하고 재사용하며, 일반 계정은 절대 변경하지 않는다. 작업 후 로컬 service-role 환경 변수를 제거한다.
4. GitHub 저장소 Settings → Secrets and variables → Actions에서 `DELTA_QA_PASSWORD`만 비밀로 설정한다. GitHub는 일반 QA 계정 비밀번호만 사용하며 service-role key가 필요 없다.
5. Actions → DELTA browser QA → Run workflow (main) 실행. 매일 04:30 KST 자동 확인도 설정되어 있다. 미설정 시 인증 테스트는 실패 상태로 표시되고 성공했다고 기록하지 않는다.

5개 역할: 신규 사용자 화면·탭, 풀루트 등록/수정, 기간별 가상 기록·통계·검색, 영문 HUB 검색, 별도 브라우저 간 동기화. 신규 가입 이메일 전달 자체와 실제 기기·Safari 검증은 포함하지 않는다.
QA는 서버 whitelist 및 비관리자 확인 후에만 자기 QA 계정으로 기록을 만든다. QA 테스트 회원은 관리자 회원 목록에서 QA TEST 소속으로 식별된다. 실제 선수 연동을 요청하거나 공개 성적/소속팀을 작성하는 테스트는 수행하지 않는다.
실패 보고는 고정 시나리오 이름과 오류 유형만 저장하고 비밀, 개인 기록, raw stack, 전체 URL, 스크린샷은 저장하지 않는다. 테스트가 중단되어도 운영 회원 데이터는 삭제되지 않는다.

## 관리자 화면에서 직접 계정을 만든 경우 (service-role key 불필요)
1. Supabase Authentication → Users → Add user로 아래 예약 이메일 5개를 직접 생성하고 이메일을 자동 확인한다. 실제 이메일 발송은 하지 않는다. QA 전용 무작위 비밀번호(24자 이상)를 5개에 동일하게 설정한다.
   - delta-qa-01@example.com
   - delta-qa-02@example.com
   - delta-qa-03@example.com
   - delta-qa-04@example.com
   - delta-qa-05@example.com
2. 각 계정으로 DELTA LOG에 처음 로그인하여 회원 행을 등록하고, 기존 DELTA LOG 관리자 회원 목록에서 5개를 일반 회원으로 승인한다. 운영 관리자 역할이나 선수 공개 연동 권한은 부여하지 않는다.
3. 위 1번의 기본 SQL 마이그레이션을 실행한 뒤 `supabase/QA_MANUAL_ENROLLMENT.sql`을 실행하여 정확한 5개 ID만 QA 목록에 등록한다. 기존 일반 회원/훈련 데이터는 수정하지 않는다.
4. GitHub Actions 저장소 비밀 `DELTA_QA_PASSWORD`에 QA 전용 암호만 직접 입력한다. 비밀번호나 관리자 키를 채팅으로 공유하지 않는다.
5. DELTA browser QA 워크플로를 실행한다. 테스트는 비관리자 및 QA 목록 등록을 다시 검사한 후에만 자신의 훈련 기록을 변경한다.
