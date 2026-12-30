# 외부 배포 설정 (Firebase Hosting + Firestore, 시험 모드)

외부 사람도 링크로 들어와 신청하고 승인받을 수 있게 하는 설정입니다.

- 화면: Firebase Hosting (`https://waong-approval.web.app`). main에 올리면 GitHub Actions가 화면과 Firestore 규칙을 같이 배포합니다
- 예전 주소: GitHub Pages (`https://sumuxlab.github.io/designdev/waong-approval/`)도 그대로 열립니다
- 저장: Firebase Firestore (`waong-approval` 프로젝트, 서울 위치, 무료 요금제 Spark)
- 로그인: 없음 (시험 모드)

## 자동 배포 준비 (처음 한 번)

1. Firebase 콘솔 > 프로젝트 설정(톱니바퀴) > 서비스 계정 탭 > `새 비공개 키 생성` > 키 생성. JSON 파일이 내려받아집니다.
2. GitHub 저장소 > Settings > Secrets and variables > Actions > `New repository secret`
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: 내려받은 JSON 파일을 메모장으로 열어 내용 전체를 붙여 넣기
3. 저장소 > Actions > `Firebase 배포 (waong-approval.web.app)` > `Run workflow`로 한 번 실행합니다.
4. 내려받은 JSON 파일은 지웁니다(이 키로 프로젝트를 고칠 수 있어서 남겨 두지 않습니다).

이후로는 규칙을 콘솔에 붙여 넣지 않아도 됩니다. 배포할 때 `firebase/firestore.rules`가 같이 올라갑니다.

## 시험 모드에서 알아 둘 것

- 링크를 아는 누구나 모든 신청을 보고, 신청하고, 결재(승인, 보완 요청)할 수 있습니다.
- 화면 오른쪽 위에 `시험 모드`라고 표시됩니다.
- "내 신청"은 신청한 브라우저에서만 내 신청으로 보입니다. 다른 기기나 다른 브라우저에서는 고치거나 철회할 수 없습니다.
- 시안은 링크나 파일로 받습니다. 파일은 Firestore에 함께 저장해서 이미지는 자동으로 줄여 올리고, PDF는 700KB까지 받습니다(무료 요금제라 Storage를 쓰지 않음).
- 실제 운영 전에는 로그인이 있는 방식으로 바꿉니다.

## 남은 설정: 보안 규칙 바꾸기 (한 번만)

이미 된 것: Firebase 프로젝트, 웹 앱 설정 값(`firebase-config.js`), Firestore 데이터베이스(서울).

1. https://console.firebase.google.com 에서 `waong-approval` 프로젝트를 엽니다.
2. 왼쪽 메뉴 **Firestore Database > 규칙** 탭을 엽니다.
3. 있던 내용을 모두 지우고 `waong-approval/firebase/firestore.rules` 내용을 그대로 붙여 넣습니다.
4. **게시**를 누릅니다.

규칙을 바꾸기 전에는 페이지가 "신청 목록을 불러올 수 없어요"를 보여 줍니다. 게시하고 1분쯤 뒤에 다시 열면 됩니다.

Authentication(Google 로그인) 설정과 `config/access` 명단 문서는 시험 모드에서 쓰지 않습니다. 이미 만들었다면 그대로 두어도 됩니다.

## 고친 뒤 다시 배포하기

`waong-approval` 안의 파일을 고치고 커밋, 푸시하면 1~3분 뒤 같은 주소에 반영됩니다. 고친 뒤에는 yds 검사를 돌립니다.

```bash
node waong-approval/dev/yds-check.mjs waong-approval/index.html
```

## 자주 생기는 문제

| 증상 | 원인과 해결 |
| --- | --- |
| "신청 목록을 불러올 수 없어요" | 보안 규칙을 아직 바꾸지 않음. 위 순서대로 규칙을 게시 |
| 저장할 때 "저장 권한이 없어요" | 규칙이 예전 것이거나, 필수 칸이 비어 있음 |
| 다른 PC에서 내 신청을 고칠 수 없음 | 시험 모드에서는 신청한 브라우저에서만 고칠 수 있음 |
| 주소가 404 | Pages 반영까지 몇 분 기다리기. 주소 끝 `/waong-approval/` 확인 |
