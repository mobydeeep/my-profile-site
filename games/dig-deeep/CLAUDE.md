# DIG DEEEP — 작업 인계 메모
위성지도·GPS 기반 굴착 게임. 정적 파일만으로 GitHub Pages(games/dig-deeep/)에서 돈다. 배포 주소: https://mobydeeep.github.io/my-profile-site/games/dig-deeep/
## 규칙
- 한국어로만 대화. 커밋 후 확인 없이 main에 푸시.
- 빌드 도구 없음. three.js 0.150.1을 jsdelivr importmap으로 로드. 번들러·npm 의존성 추가 금지.
- 외부 이미지·음원 없음. 그림은 캔버스·코드로, 소리는 WebAudio 합성으로.
- 그림체: 장난스럽지 않은 귀여움(Sky 빛의 아이들 분위기), 판타지 마을 일러스트풍 쿼터뷰 + 현대 도심. 파스텔 일색·픽셀·네온 금지.
- 고증: 표준품셈(8시간/일) 굴착 속도, 국토부 시추 지층 분류, 서울 기반암(호상편마암·대보화강암), 매장유산 발견 시 작업 중지·30일 내 신고.
## 파일 (예전 world.js는 여러 파일로 나뉘어 없음)
- index.html: 부트스트랩 모듈이 THREE·THREEX(후처리)를 전역에 올린 뒤 순서대로 스크립트 로드
- js/data.js: 지층 LAYERS, genGeology(lat,lon), 아이템 30종, 장비 TOOLS(삽 0.007㎥/회, 곡괭이, 미니 0.08, 브레이커 0.4), 펌프·랜턴, 가격표
- js/map.js: OSM Overpass(미러 3곳, 11초 타임아웃, localStorage 30일 캐시), 실패 시 genMap 생성 도시, DD.toLocal·DD.toLatLon
- js/w_core.js: 렌더러·후처리·품질·하늘(낮/노을/밤)·카메라(map/cut/fly)·탭 입력 W.onTapGround·_.updaters 루프
- js/w_city.js: 지면, 건물(가리면 반투명), 도로·나무·가로등·차·행인·새, 부지 자리 구멍 W.rebuildGround
- js/w_actors.js: 코드로 만든 캐릭터 리그(대기·걷기·삽질·사다리·환호), 굴착기, 덤프트럭, 조준원·핀·랜턴·윈치
- js/w_pit.js: 여러 부지 구덩이(계단식 사면·흙더미·울타리·사다리), 활성 부지, 걷기(GPS 반경 60m, 건물 차단), 투시, 3D 단면(재질별 clipping), 연출
- js/cutaway.js: 단면 텍스처(지층 질감·안 판 곳 어둠·발견물·지하수), 깊이 눈금·지층 알약, 아이템 아이콘
- js/audio.js: 효과음·생성형 BGM·환경음
- js/minimap.js: 원형 미니맵 + 전체 지도(Esri 위성 타일, 실패 시 도식 지도), 부지 목록, 탭 이동
- js/game.js: 저장(localStorage + Claude 아티팩트 db), 부지별 지층·부피 테이블, 굴착·발견·자동 굴착(오프라인 정산), 상점·가방·의뢰·도감·거래소, 튜토리얼 6단계, GPS watch
- js/config.js: Supabase URL·anon 키(비우면 로컬 모의 서버)
- js/net.js: 거래소·저장 서버(DD.Net, 모의/Supabase, 가격 밴드·수수료 검증)
- supabase.sql / README.md: 스키마·RPC·설정 안내
- CHECKLIST.md: 1차 완성 체크리스트(전부 완료)
- sw.js: 같은 출처는 네트워크 우선, 라이브러리·위성 타일은 캐시 우선(dd-v5)
- 저장 구조: S.sites[key]={lat,lon,V,D,spoil,mix,auto,finds,...}, key는 "lat5,lon5". S.anchor(지도 중심), S.player(마지막 위치)
## 알려진 미비점
- 1~5번(고도·서버 검증·저장 덮어쓰기·내구도 등·건물 관통)은 1차 체크리스트에서 해결. 거래소 실서버는 config.js에 키를 넣어야 동작.
## 테스트
python3 -m http.server 후 헤드리스 크롬(swiftshader) 390x844. 외부 지도·위성·GPS가 막히면 생성 도시·도식 지도·서울시청(37.5663,126.9779)으로 검증. 모든 js는 node --check 통과.
