# DELTA LOG

운영 환경 v3.11.5 · PROD v3.11.0 기반

기존 운영 Supabase, 이메일 인증, 브라우저 저장 키 및 PWA 설정 유지.
DEV 관리자 별칭과 개발 배지는 제외.

## 배포
기존 운영 기록을 동기화하고 백업한 뒤 delta-log 저장소 루트에 패치 파일을 동일 경로에 덮어쓴다. DEV 저장소에 복사하지 않는다. 비밀번호나 개인 기록 백업을 공개 저장소에 올리지 않는다.

## 구성
- js/core: 계정, 인증, 공통 기능, DB
- js/training, calendar, statistics, profile, settings: 기능별 모듈
- js/localization, design 및 css: 언어와 디자인
- sw.js, version.json: 오프라인 및 업데이트 관리
- 번호형 호환 파일 및 이전 캐시는 유지

새 서비스 워커는 앱 셸 준비 후 대기하며 사용자 승인 또는 기존 클라이언트 종료 후 활성화된다. 실제 Safari 및 운영 서버 검증은 배포 후 필요하다.
