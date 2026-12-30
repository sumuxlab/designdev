# YBM 캐릭터 와옹프렌즈 사용 승인

회사 캐릭터 와옹이를 디자인에 쓸 때 메일로 주고받던 사용 허가를 한 페이지에서 신청하고 승인하는 도구입니다.

- 외부 배포 주소: https://waong-approval.web.app (Firebase Hosting, main에 올리면 자동 배포. 설정은 SETUP.md)
- 예전 주소: https://sumuxlab.github.io/designdev/waong-approval/ (GitHub Pages, 같은 데이터를 씀)
- 사내 시험용 주소: https://claude.ai/artifact/NrUsjSco1FYXzFi11K2s5f (claude.ai 아티팩트, 데이터는 따로)
- 디자인 시스템: yds v1.2.0 (`yds/` 폴더에 CSS, JS, Pretendard 글꼴을 함께 넣음)

## 폴더

| 경로 | 내용 |
| --- | --- |
| `index.html` | 페이지 전체 (화면, 서비스 CSS, 스크립트) |
| `yds/` | yds 원본 파일. 고치지 않습니다. 버전을 올릴 때만 통째로 바꿉니다 |
| `firebase-config.js` | Firebase 웹 앱 설정 값 (SETUP.md 2단계) |
| `firebase/adapter.js` | Firestore 저장을 페이지에 연결 (시험 모드: 로그인 없음) |
| `firebase/firestore.rules` | Firestore 보안 규칙 (Firebase 콘솔에 붙여 넣음) |
| `SETUP.md` | 외부 배포 설정 순서 |
| `dev/mock.js` | 로컬 확인용 가짜 데이터 |
| `dev/yds-check.mjs` | yds 규칙 검사 스크립트 |

## 로컬에서 보기

`designdev` 폴더에서 아래를 실행하고 http://localhost:5184 을 엽니다. 예시 데이터로 동작하고, 새로 고치면 처음 상태로 돌아갑니다.

```bash
python -m http.server 5184 --directory waong-approval
```

- 승인 담당자 화면: http://localhost:5184/
- 신청자 화면: http://localhost:5184/?as=requester
- 빈 화면: http://localhost:5184/?empty

## 고친 뒤 점검

```bash
node waong-approval/dev/yds-check.mjs waong-approval/index.html
```

오류와 주의가 0개여야 합니다.

## 배포

외부 배포는 GitHub Pages로 합니다. 처음 설정은 [SETUP.md](SETUP.md)를 따릅니다. 설정을 마친 뒤에는 고치고 커밋, 푸시하면 1~3분 뒤 같은 주소에 반영됩니다.

페이지는 데이터 연결을 세 가지 중 하나로 고릅니다.

| 열린 곳 | 연결 |
| --- | --- |
| GitHub Pages (firebase-config.js 에 설정 있음) | Firestore, 로그인 없음 (시험 모드) |
| localhost, 파일 | 예시 데이터(dev/mock.js). 주소 끝에 `?firebase`를 붙이면 Firebase |
| claude.ai 아티팩트 | claude.ai 런타임 |

## 데이터

| 위치 | 내용 |
| --- | --- |
| `requests/<id>` | 승인 요청 (신청자 이름 `requesterName`, 부서 `requesterDept`, 사용용도 `project`, 사용 URL `usageUrl`, 시안 링크 또는 파일, 만든 브라우저 id). 예전 신청서에는 사용 기간, 사용처, 매체, 형태, 목적이 있을 수 있음 |
| `decisions/<신청 id>` | 결재 (승인 `approved` 또는 보완 요청 `rejected`, 의견, 결재 시각, 이력). 예전 `revise`(수정 요청)는 보완 요청으로 읽음 |
| `drafts/<id>` | 외부 배포에서 올린 시안 파일 (데이터, 형식, 파일 이름). 신청서의 `draftId`가 `fs:<id>` |
| `data/users/<id>/inbox` | 사람(브라우저)마다 알림 읽음 기록 |

외부 배포(GitHub Pages)는 지금 **시험 모드**입니다. 로그인이 없어서 링크를 아는 누구나 보고, 신청하고, 결재할 수 있습니다. 규칙은 `firebase/firestore.rules`이고, 저장하는 값의 모양만 확인합니다. 실제 운영 전에는 로그인이 있는 방식으로 바꿉니다.

claude.ai 페이지는 claude.ai 공유 권한을 따릅니다(결재는 편집자, 신청은 참여자).

## 기능

- 승인 요청: 신청자(이름, 부서), 사용용도, 사용 URL(선택), 시안(링크 또는 파일). 수정, 철회 가능. 외부 배포에서는 파일을 Firestore `drafts` 문서에 저장(사진은 자동으로 줄이고, SVG와 PDF는 700KB까지, 10개까지)
- 결재: 승인 또는 보완 요청 두 가지. 보완 요청은 고칠 부분을 꼭 적음. 승인하면 `WY-날짜-코드` 승인번호 발급
- 보완 요청을 받으면 고쳐서 다시 신청하면 승인 대기로 돌아감
- 알림: 승인 담당자는 새 신청과 재신청, 신청자는 내 신청의 결재 결과와 사용 기간 종료(7일 전, 종료 후)를 페이지 안에서 알림으로 봅니다. 읽은 기록은 사람마다 따로 남습니다
- 기간 만료: 종료일이 지난 승인 건은 `기간 만료`로 따로 모으고, 7일 안에 끝나는 건은 `종료 D-n`으로 표시합니다. 신청자는 이전 내용을 채운 채로 기간 연장 신청을 할 수 있습니다

## 그룹웨어 연동 자리

신청자 이름과 부서는 나중에 그룹웨어 정보로 채울 예정입니다. 페이지는 `window.appGroupwareProfile()`이 있으면 불러서, 돌려준 `{ name, dept }`로 신청자 칸을 채우고 잠급니다. 지금은 이 함수가 없어서 직접 적습니다(로그인 없이 쓸 수 있게 유지).

```js
// 예: 그룹웨어 연동 스크립트에서
window.appGroupwareProfile = async () => ({ name: '홍길동', dept: '플랫폼사업부 디자인팀' });
```

## 아직 없는 것

- 메일, 메신저 알림: 알림은 페이지를 열었을 때만 보입니다. 메일이나 Slack으로 보내려면 커넥터 연동이 필요합니다
- yds 승인 도장은 yds 컴포넌트가 아니라 서비스 CSS로 만든 요소입니다(색은 `--ds-color-fg-critical`)
