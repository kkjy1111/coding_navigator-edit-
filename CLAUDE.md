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
| `student.html` — 학생 활동(단계 탭 3개: 01 문제풀기 · 02 프로젝트 가이드 · 03 프로젝트 제출, 그리고 단계가 아닌 도구 2개: 오류 도우미 · 학습 분석) | `src/main.js` | `styles.css` + `app.css` + `student.css` + `practice.css` |
| `teacherMonitor.html` — 교사 모니터링(관리자 UID만) | `src/admin.js` | `styles.css` + `app.css` + `practice.css` + `teacher.css` |

- `src/styles.css` — 공통 스타일(색상 변수, 헤더, 버튼, 토스트, 푸터)
- `src/index.css` — 메인 페이지 전용 / `src/app.css` — 학생·교사 페이지 공통 / `src/student.css` — 학생 페이지 전용(프로젝트 가이드는 하늘색 테마) / `src/practice.css` — 문제풀기 화면(학생 01 문제풀기 + 교사 '문제 정답' 화면 공용)
- `src/tabs.js` — 학생·교사 페이지 탭 전환(탭이 열리면 패널에 `tabshow` 이벤트)
- 학생 단계: `src/practice.js`(01 문제풀기) · `src/project.js`(02 프로젝트 가이드, 가이드라인 만들기 하루 3회 제한) · `src/submit.js`(03 프로젝트 제출)
- 학생 도구(단계 탭에 없음, `src/helper.js`가 열고 닫음)
  - 오류 도우미: 화면 왼쪽 가장자리의 탭. 누르면 어느 단계에서든 오류 피드백 화면(`#panel-feedback`, `src/feedback.js`, 코드 1,000자·하루 3회 제한)이 현재 화면 위에 왼쪽 서랍으로 열림(넓은 화면에서는 코드와 힌트가 좌우로 나란히)
  - 학습 분석: 헤더의 '메인 화면' 오른쪽 버튼. 누르면 단계 탭·단계 화면 대신 학습 분석 화면(`#panel-analysis`, `src/analysis.js`)이 보이고, 다시 누르거나 '학습 단계로 돌아가기'로 돌아옴(`main`의 `data-view`로 전환)
- 01 문제풀기의 보상 그림(햄스터, `student.html`의 `#pr-pet` SVG + `student.css`의 `.pet`): 한 개념의 문제를 모두 풀면 그 개념의 선물이 생김(출력→'안녕!♥' 말풍선, 변수와 자료형→통통한 볼주머니, 입력→쫑긋한 귀, 선택 구조→활짝 벌린 두 팔, 반복 구조→쳇바퀴, 리스트→줄줄이 해바라기씨). 모든 개념을 다 풀면 왕관을 쓴 햄스터가 축하하는 그림. 카드 높이는 왼쪽 글(제목·전체 개수~순서 안내 목록)에 맞춰 고정, 개념 버튼은 그 아래 전체 폭. 개념 버튼은 개수와 상관없이 한 줄(같은 너비 열)
- 01 문제풀기의 폭죽(`src/fireworks.js`, canvas, 소리 없음): 모두 하트 모양. 한 개념의 5문제를 모두 맞힌 순간 7발, 모든 개념을 끝내면 12발(마지막은 가운데 큰 하트). 함께 '○○ 단계 완료! 햄스터 만들기: …' 알림창(practice.js `celebrate`)이 6초 동안 뜸. '동작 줄이기' 설정이면 표시하지 않음
- 01 문제풀기: 개념·난이도 선택, 문제마다 정답 코드 입력 칸 → '정답 확인', 개념별 맞힌 개수(예: 2/5) 표시. 힌트는 '정답 확인'을 한 번 이상 한 문제만 열림. AI를 쓰지 않음. 쓴 코드는 브라우저(localStorage, 학생 UID별)에만 저장하고, 푼 문제 목록은 교사가 볼 수 있게 Firestore `practice/{uid}`에도 저장(다른 기기에서 푼 문제도 합쳐짐)
  - `src/problems.js` — 예제 문제(출력 · 변수와 자료형 · 입력 · 선택 구조 · 반복 구조 · 리스트, 개념별 난이도 하 2 · 중 2 · 상 1)와 문제별 인정 정답 `answers`. 힌트에 정답 코드는 넣지 않음
  - `problem.mistakes` — 오답일 때 자주 하는 실수(예: 숫자 변수 + '글자')를 찾으면 일반 안내 대신 그 설명을 보여 줌
  - `src/solutions.js` — 정답을 맞힌 뒤 보여 주는 모범 답안. 여러 방법으로 풀 수 있는 문제(1-5, 4-4, 4-5, 5-2~5-5, 6-4)는 for/while, and/or처럼 실제로 다른 풀이 2~3개, 나머지는 1개. 여기 있는 코드는 자동으로 정답 목록에도 들어감
  - `src/grader.js` — 정답 비교. 코드를 **실행하지 않고** 인정 정답과 글자로 비교(빈칸·따옴표·주석·변수 이름·`input()` 안내 문구 차이는 무시). 목록에 없는 풀이는 맞아도 정답으로 확인되지 않으므로, 새 풀이가 나오면 `answers`에 추가
  - `src/code-editor.js` — 코드 입력 칸의 줄 번호, Tab·Enter 들여쓰기
- '코드를 작성할 Colab 파일 만들기'(왼쪽 가장자리의 '코드 작성 파일' 탭으로 여는 서랍, `#colab-drawer`, `src/colab-step.js`): ① 학번·이름 입력 → 문제풀기 파일 `[문제풀기]_학번이름.ipynb` 만들기, ② 프로젝트 제목(계획서의 프로젝트 이름이 기본값) 입력 → 프로젝트 파일 `[프로젝트 제목]_학번이름.ipynb` 만들기(학번·이름은 ①의 것). 각 부분에 '이름 복사'와 '새 Colab 파일 열기'(빈 Colab 파일), 그 아래 '파일 이름 바꾸는 방법 보기'(접었다 펴는 안내·예시 사진)
- 03 프로젝트 제출: Colab 파일(.ipynb) 올리기 → 발표 슬라이드 확인 · 전체 화면 발표 · 인쇄(PDF) → '선생님께 제출'
  - `src/colab.js` — 빈 Colab 파일 주소(`COLAB_NEW_URL`)와 파일 이름 만들기(`colabFileName`). Google Drive API는 쓰지 않음(학생이 빈 파일을 열고 이름을 직접 바꿈). 학번·이름은 브라우저(localStorage)에만 저장
  - `src/notebook.js` — ipynb 읽기(1MB 이하). 원본 글자 그대로(`original`)와, 코드·설명 셀만 남긴 작은 사본(`notebook`, 250,000자 이하, 슬라이드용)을 만듦. Storage는 쓰지 않음
  - 저장: `submissions/{id}`(계획서·단계·작은 사본)와 `submissionFiles/{id}`(원본)를 같은 ID로 한 번에(batch) 저장. 원본은 교사가 '원본 내려받기'를 누를 때만 읽음. Firestore 문서 크기 한도(약 1MB) 때문에 그보다 큰 파일은 받을 수 없음
  - `src/slides.js` — 발표 슬라이드(16:9, 고정 형식: 표지 → 프로젝트 소개 → 입력과 출력 → 변수와 자료형 → 제어 구조 → 제작 과정 → 완성 코드 → 마무리)와 넘겨 보는 뷰어. 계획서 ①~⑦(⑧ 걱정되는 부분은 슬라이드에 넣지 않음), 단계 체크 현황, 올린 코드만 바뀜. 학생·교사 페이지 공용, 스타일은 `app.css`(슬라이드 안 크기는 `cqw` 단위)
- 교사 기능: `src/teacher-dashboard.js`(왼쪽 사이드바 날짜·학생 필터, 숨기기/펼치기, 단계별 기록 보기·삭제. 헤더의 '문제 정답' 버튼(`src/teacher-answers.js`): 학생의 01 문제풀기와 같은 화면에서 코드 입력 칸 대신 힌트·모범 답안(여러 풀이)·정답으로 인정하는 코드([ A | B ] 표기)를 보여 줌. 문제풀기 탭: 학생별로 단계마다 푼 개수·푼 문제 번호·전체 개수. 학생 정보 탭(`src/teacher-students.js`): 모든 학생의 반·번호·이름을 표에서 고치고 '저장', '삭제'는 그 학생의 정보와 모든 기록을 지움(로그인 계정은 Firebase 콘솔에서 따로 삭제), 반 선택, 반·번호가 없는 학생은 '미입력'. 사이드바 학생 목록과 기록 제목은 '3반 15번 이름'으로, 반·번호 순서. 사이드바의 '반' 체크로 그 반의 학생·기록만 보기. 탭마다 '정렬'(날짜 최신순·날짜 오래된순·반·번호순, 브라우저에 기억). 프로젝트 제출 탭: 올린 Colab 파일의 셀 보기(`src/notebook-view.js`, '실행 결과도 보기'는 원본을 불러옴)·발표 슬라이드·ipynb 원본 내려받기) · `src/teacher.css`
- `netlify/functions/ai.mjs` — AI 요청을 서버에서 처리하는 Netlify Function(`/.netlify/functions/ai`). 키(`AI_API_KEY`)는 서버에만 있음. Firebase 로그인(ID 토큰) 확인, 요청 종류(`hint`·`guide`·`analysis`)에 맞는 지시문을 서버가 고름, 오류 도우미·가이드라인은 오늘 횟수(`dailyCounts`)가 남아 있을 때만 요청. OpenAI Responses API / Claude 공식 SDK / Upstage Chat Completions, 키 확인, 오류 안내. Netlify 실행 한도(약 60초) 때문에 55초에서 끊음
- `src/api.js` — 브라우저 쪽: 로그인 토큰과 함께 위 함수를 부름(`verifyApiKey`, `generateText`), 서버가 알려 준 AI 종류·모델을 `aiConfig`에 담음
- `vite.config.js` — `npm run dev`에서도 `/.netlify/functions/ai`를 같은 함수로 처리(`.env.local`의 `AI_*` 사용). `vite preview`에는 없음. `netlify.toml` — 빌드·함수 폴더 설정
- `src/ai-status.js` — AI 연결 상태 표시. 키가 실제로 확인되어야 AI 버튼이 활성화됨
- `src/prompts.js` — AI 지시문(정답 코드 제공 금지 등) / `src/plan-fields.js` — 프로젝트 계획서 항목 ①~⑧
- `src/firebaseConfig.js` — Firebase 초기화(`app`, `auth`, `db`, `googleProvider`), 값은 `VITE_FIREBASE_*` 환경 변수
- `src/auth.js` — Google 로그인, 이메일/비밀번호 로그인·회원가입(이름은 displayName으로 저장, 반·번호·이름은 `index.js`가 가입 직후 `users/{uid}`에 저장)·비밀번호 재설정 메일, 로그아웃, `requireLogin()`(학생 페이지), `requireAdmin()`(교사 페이지, `VITE_ADMIN_UIDS`)
- `src/store.js` — Firestore 저장(`users/{uid}`(반·번호·이름, 학생은 가입 때 한 번 만들고 수정은 교사만), `practice/{uid}`(문제풀기에서 푼 문제 목록), `questions`, `analyses`, `projectLogs`, `projects/{uid}`, `submissions`, `submissionFiles`, `dailyCounts/{uid}_{한국시간 날짜번호}`). 모든 기록에 uid·name·email·step 기록. 하루 횟수(`DAILY_LIMITS`)는 기록과 같은 트랜잭션에서 카운터를 올림
- `firestore.rules` — Firestore 보안 규칙(최소 권한, 필드·길이 검사, 하루 횟수 제한). 콘솔에 붙여넣어 게시. 관리자 UID를 `VITE_ADMIN_UIDS`와 맞춤. **저장 필드·글자 수·횟수를 바꾸면 규칙도 함께 수정**
- `storage.rules` — Storage 미사용이므로 모든 접근 거부
- `src/markdown.js`(marked + DOMPurify) · `src/dom.js` · `src/toast.js` — 화면 도우미
- `public/favicon.svg` — 로고 겸 파비콘
- 폰트: `pretendard`, `@fontsource-variable/jetbrains-mono` (npm 설치, 각 JS 진입 파일에서 import)
- `.env.local` — `AI_PROVIDER`(openai | claude | upstage), `AI_API_KEY`, `AI_MODEL`(선택) — 서버(함수)용, `VITE_` 붙이지 않음 / `VITE_FIREBASE_*`, `VITE_ADMIN_UIDS`(쉼표 구분), Git 제외

## API Key 주의

- `VITE_` 환경 변수는 빌드 결과(브라우저 JS)에 그대로 포함되어 누구나 볼 수 있습니다. AI 키에는 절대 `VITE_`를 붙이지 않습니다.
- AI 요청은 Netlify Function(`netlify/functions/ai.mjs`)에서만 하고, 키는 `AI_API_KEY`(서버 전용)로 둡니다. 브라우저 코드에서 AI 서비스를 직접 부르지 않습니다.

## 빌드 및 배포

- 개발 서버: `npm run dev`
- 빌드: `npm run build` → `dist` 폴더 생성
- Netlify 설정
  - Build command: `npm run build`
  - Publish directory: `dist`
  - 환경 변수: Netlify 사이트 설정 > Environment variables에 `VITE_FIREBASE_*`, `VITE_ADMIN_UIDS`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`(선택) 등록 (`.env.local`은 업로드되지 않음). 예전 `VITE_API_KEY`는 삭제
  - Functions 폴더: `netlify/functions` (`netlify.toml`에 설정됨)
  - Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 Netlify 주소 추가
