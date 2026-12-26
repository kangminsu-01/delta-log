/* 운영 환경: 기존 v3.9.9 브라우저 저장 키를 그대로 사용한다. */
const deltaProdLocal=window.localStorage,deltaProdSession=window.sessionStorage;

// 운영 환경: 로컬 주소에서도 로그인 우회를 허용하지 않는다.
const deltaPreview = false; // PROD: 실제 계정 인증 및 동기화 사용

window.deltaLogVersion=(document.currentScript?.src&&new URL(document.currentScript.src).searchParams.get('delta-v'))||'3.14.43';
