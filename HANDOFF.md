# 커타 — 인계

- 사용자 원문(12-17): "그거하자 온라인카페 실사 처럼 만들어 웹게임이고 주문하고 5000원하고 내꺼 채널보면 돈벌고 내가 흦연실 만들었는데 누가 나보다 잘만듬 짜증나니까 넌더 잘만들어 개지리게"
- 주소: https://keotacafe.onrender.com (화면, Render 정적 사이트 — 잠들지 않음)
- 손님 연결: https://keotaws.onrender.com (Node 웹소켓, 무료라 15분 비면 잠듦 → 첫 손님은 30초쯤 뒤에 다른 손님이 보임. 그동안 혼자서 주문·적립은 다 됨)
- 저장소: github.com/joyoungdo123-sketch/keota (공개). Render Blueprint 「keota」(render.yaml)
- **배포는 자동이 아님**: 공개 저장소 주소로 연결해서 push해도 안 올라간다. push 뒤 Render 대시보드에서 keotacafe·keotaws 각각 Manual Deploy → Deploy latest commit.
- 무료 시간 아끼기: 작업 공간 전체 무료 750시간/월을 서비스들이 나눠 쓴다. 스스로 깨우기는 기본 끔(KEEP_AWAKE=1일 때만).

## 구조
- `server/` hub.js(방·채팅·쏘기, 제한: 채팅 5초 3개·입장 2초 1번·쏘기 5초 1번·메시지 2KB), index.js(정적+/ws+/stats), 시험 `npm test`
- `public/js/` main(연결·화면), scene+shader(실사 그림 + 깊이 시차·빗방울·눈·바다·촛불), cafe(잔·진동벨·손님 자리·김), order(주문 흐름), tv(유튜브 적립 1초 50원), data(메뉴·공간 좌표·영상 목록·API 주소)
- 그림: `art/gen/` 원본(제미나이·GPT), `tools/assets.py`로 public/art 변환, 음료 따내기 `tools/cutout.py`, 효과음 `tools/sfx.py`(ElevenLabs), 바리스타 목소리 `docs/VOICE.md`
- 로컬: `node server/index.js` → http://localhost:8790 , `?dev`면 window.dev로 시험 조작

## 남은 것(사소)
- 손님 잔이 화분 옆 등 어색한 자리 몇 곳(바다 가로·비 세로), 같은 브라우저 탭 두 개면 카페 머니가 서로 덮어씀
- TV 적립(시청 보상)은 유튜브 정책상 조회수에서 걸러질 수 있음 — 채널 영향 보이면 '적립'을 '보는 동안 무료 리필' 같은 방식으로 바꾸기
