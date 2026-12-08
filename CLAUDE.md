# 프로젝트 작업 규칙

이 프로젝트는 Vanilla JavaScript를 사용하는 Vite 프로젝트입니다.
GitHub에 업로드한 후 Netlify와 연동하여 배포합니다.
코드 작업 전에 반드시 이 문서를 확인하고 아래 규칙을 따릅니다.

## 작업 규칙

1. HTML, CSS, JavaScript 코드는 각각 분리된 파일로 작성합니다.
2. `index.html`은 프로젝트 루트에, 애플리케이션의 CSS와 JavaScript 파일은 `src` 폴더에 작성합니다. `vite.config.js` 등 설정 파일은 프로젝트 루트에 둡니다.
3. JavaScript는 모듈 방식(`<script type="module">`)으로 연결하고, CSS는 각 페이지의 JavaScript 진입 파일에서 `import`하여 Vite 빌드에 포함되도록 합니다.
4. 외부 JavaScript 라이브러리는 `npm install`로 설치하고 `import`하여 사용합니다. CDN 방식은 사용하지 않습니다.
5. 기존 파일과 설정이 있다면 먼저 확인하고 필요한 부분만 수정합니다.

## 구조

멀티 페이지 앱입니다. 페이지를 추가하면 `vite.config.js`의 `build.rolldownOptions.input`에도 등록합니다.

| 페이지 (루트) | JS 진입 파일 | CSS |
|---|---|---|
| `index.html` — 메인(Google 로그인 · 기능 소개, 해시로 화면 전환) | `src/index.js` | `styles.css` + `index.css` |
| `student.html` — 학생 활동 | `src/main.js` | `styles.css` + `app.css` + `student.css` |
| `teacherMonitor.html` — 교사 모니터링(관리자 UID만) | `src/admin.js` | `styles.css` + `app.css` + `teacher.css` |

- `src/styles.css` — 공통 스타일(색상 변수, 헤더, 버튼, 토스트, 푸터)
- `src/index.css` — 메인 페이지 전용 / `src/app.css` — 학생·교사 페이지 공통 / `src/student.css` — 학생 페이지 전용(프로젝트 가이드는 하늘색 테마)
- `src/tabs.js` — 학생·교사 페이지 탭 전환
- 학생 기능: `src/feedback.js`(01 오류 피드백, 코드 1,000자·하루 3회 제한) · `src/analysis.js`(02 학습 분석) · `src/project.js`(03 프로젝트 가이드, 가이드라인 만들기 하루 3회 제한)
- 교사 기능: `src/teacher-dashboard.js`(왼쪽 사이드바 날짜·학생 필터, 숨기기/펼치기, 단계별 기록 보기·삭제) · `src/teacher.css`
- `src/api.js` — AI 요청(OpenAI Responses API / Claude 공식 SDK / Upstage Chat Completions), 키 확인, 오류 안내
- `src/ai-status.js` — AI 연결 상태 표시. 키가 실제로 확인되어야 AI 버튼이 활성화됨
- `src/prompts.js` — AI 지시문(정답 코드 제공 금지 등) / `src/plan-fields.js` — 프로젝트 계획서 항목 ①~⑧
- `src/firebaseConfig.js` — Firebase 초기화(`app`, `auth`, `db`, `googleProvider`), 값은 `VITE_FIREBASE_*` 환경 변수
- `src/auth.js` — Google 로그인/로그아웃, `requireLogin()`(학생 페이지), `requireAdmin()`(교사 페이지, `VITE_ADMIN_UIDS`)
- `src/store.js` — Firestore 저장(`questions`, `analyses`, `projectLogs`, `projects/{uid}`, `dailyCounts/{uid}_{한국시간 날짜번호}`). 모든 기록에 uid·name·email·step 기록. 하루 횟수(`DAILY_LIMITS`)는 기록과 같은 트랜잭션에서 카운터를 올림
- `firestore.rules` — Firestore 보안 규칙(최소 권한, 필드·길이 검사, 하루 횟수 제한). 콘솔에 붙여넣어 게시. 관리자 UID를 `VITE_ADMIN_UIDS`와 맞춤. **저장 필드·글자 수·횟수를 바꾸면 규칙도 함께 수정**
- `storage.rules` — Storage 미사용이므로 모든 접근 거부
- `src/markdown.js`(marked + DOMPurify) · `src/dom.js` · `src/toast.js` — 화면 도우미
- `public/favicon.svg` — 로고 겸 파비콘
- 폰트: `pretendard`, `@fontsource-variable/jetbrains-mono` (npm 설치, 각 JS 진입 파일에서 import)
- `.env.local` — `VITE_AI_PROVIDER`(openai | claude | upstage), `VITE_API_KEY`, `VITE_AI_MODEL`(선택), `VITE_FIREBASE_*`, `VITE_ADMIN_UIDS`(쉼표 구분), Git 제외

## API Key 주의

- `VITE_` 환경 변수는 빌드 결과(브라우저 JS)에 그대로 포함되어 누구나 볼 수 있습니다. 로컬 테스트 용도로만 사용합니다.
- 실제 키가 들어간 빌드를 공개 배포하지 않습니다. 배포 시에는 Netlify Functions 또는 별도 백엔드로 API 요청을 옮깁니다.

## 빌드 및 배포

- 개발 서버: `npm run dev`
- 빌드: `npm run build` → `dist` 폴더 생성
- Netlify 설정
  - Build command: `npm run build`
  - Publish directory: `dist`
  - 환경 변수: Netlify 사이트 설정 > Environment variables에 `VITE_FIREBASE_*`, `VITE_ADMIN_UIDS` 등록 (`.env.local`은 업로드되지 않음)
  - Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 Netlify 주소 추가
