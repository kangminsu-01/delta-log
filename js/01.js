/* 운영 환경: 기존 v3.9.9 브라우저 저장 키를 그대로 사용한다. */
const deltaProdLocal=window.localStorage,deltaProdSession=window.sessionStorage;

// 로컬 전용 미리보기: 운영 주소에서는 활성화되지 않는다.
const deltaPreview = ['127.0.0.1','localhost'].includes(location.hostname); // PREVIEW: 로컬 테스트만 허용
