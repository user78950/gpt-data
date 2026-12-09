# 공고레이더 MVP

행사·영상·디자인 스튜디오를 위한 나라장터 용역 공고 추천 MVP입니다. 단순 키워드 알림이 아니라 회사의 관심 분야와 제외 분야를 반영해 `우선 검토`와 `검토 후보`만 보여줍니다.

## 시작하기

```powershell
cd C:\Users\Jya\Documents\ChatGPT\gpt-data
Copy-Item .env.example .env
# .env에 G2B_SERVICE_KEY 입력
npm.cmd run sync:service
npm.cmd run dev
```

브라우저에서 `http://127.0.0.1:3000`을 엽니다.

## 명령어

| 명령어 | 역할 |
| --- | --- |
| `npm.cmd run pull:service` | 최근 용역 공고 API 연결만 확인 |
| `npm.cmd run sync:service` | 공고를 SQLite에 저장하고 추천 점수 계산 |
| `npm.cmd run dev` | 로컬 대시보드 실행 |
| `npm.cmd test` | 추천 규칙 테스트 |

## 추천 방식

- 행사·영상·디자인 주제, 추가 키워드, 최근 참여 공고를 점수에 반영합니다.
- CCTV·청소·경비·물품구매처럼 스튜디오 업무와 다른 공고는 제외합니다.
- 목록 기반 추천은 `1차 추천`으로 표시합니다. 상세 API가 해당 공고번호와 정확히 일치할 때만 면허·지역·첨부파일을 `조건 확인 완료`로 표시합니다.
- 조달청 상세 API가 공고번호와 일치하지 않는 응답을 주면 안전하게 1차 추천 상태를 유지합니다. 원문 참가자격은 반드시 나라장터에서 최종 확인해야 합니다.

## 환경 변수

`.env`는 절대 Git에 올리지 않습니다.

```ini
G2B_SERVICE_KEY=발급받은_입찰공고정보서비스_키
G2B_COLLECTION_DAYS=7
G2B_ENRICH_LIMIT=15
```

`G2B_ENRICH_LIMIT`은 매번 상세 조건을 추가 조회할 최대 후보 수입니다. 기본값 15, 최대 30입니다.

## 데이터

로컬 데이터는 `data/radar.db`에 저장되며 `.gitignore` 대상입니다. 실제 API 키와 수집 데이터는 저장소에 포함되지 않습니다.
