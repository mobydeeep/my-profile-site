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
- js/map.js: OSM Overpass(미러 4곳, 미러당 12초, localStorage dd.osm5 30일 캐시). 멀티폴리곤·building:part·높이/지붕/색/재질·역사 건축·차로/일방/다리·광장·녹지 종류·담장·철도·노드 시설물(나무·횡단보도·신호등·정류장·지하철 입구·가로등·벤치·따릉이·분수) 파싱, 지하·실내 제외. 용도 구역(주거·상업·학교·사적·관광지) map.zones. DD.infill: OSM에 건물이 덜 그려진 시가지를 위성 식생·주변 건물 비율로 판단해 실제 길을 따라 필지(상가·다세대·아파트)로 채움(gen 표시). DD.fetchSatCover: Esri z16 타일로 4m 녹지 격자(dd.sat1 캐시). 실패 시 genMap 생성 도시(DD.emptyMap), DD.toLocal·DD.toLatLon
- js/w_core.js: 렌더러·후처리·품질(시작 FPS 자동 조정)·하늘(낮/노을/밤)·원경 산·스카이라인 고리·날씨(맑음/비/눈/안개, 날짜·3시간 단위 자동, W.setWeather)·카메라(map/cut/fly, _.ease·_.FLY=1.1s)·흔들림 세기·탭 입력 W.onTapGround·_.updaters 루프
- js/w_city.js: 지면 캔버스(위성 녹지 마스크로 잔디/포장, 광장·녹지 종류·철도·주차장·보도·자전거길, 한국식 노면표시: 황색 중앙선·흰 점선·정지선·화살표, 실제 횡단보도 우선·없는 교차로만 추정, 맨홀). 건물: 실제 높이·min_height 캐노피·지붕 모양(기와 팔작·모임·박공·각뿔·맨사드·돔)·외장 색·유리 지붕·돌출 간판. 실제 가로수·시설물(buildStreetFurniture)·이름표(W.setLabels) + 셰이더(젖음·눈), 물(잔물결·하늘 반사·둔치), 건물 용도 4종(아파트·업무·상가·주택, 1층 상가·옥상 설비·밤 창문), 나무 4종(120m 청크), 가로등·차·행인(구덩이 구경)·새(굴착 소리에 날아오름), 부지 자리 구멍 W.rebuildGround. 다리·고가·육교(prepBridges/buildBridges: 이어진 bridge 구간의 높이 곡선, 상판·거더·난간·교각·가로등, 차가 상판 높이로 달림), 채운 건물(gen)은 재질·180m 구역별로 묶어 그리고 카메라-캐릭터 사이를 점묘로 지우는 셰이더(seeThrough), 주택가 전봇대·전선, 경복궁 행각 같은 ㄱ자·고리 건물은 변을 따라 기와 회랑 지붕 + 단청 띠
- js/w_actors.js: 코드로 만든 캐릭터 리그(대기·걷기·삽질·사다리·환호, 12초 대기 시 앉기·하늘 보기·물 마시기·기지개), 굴착기(회차별 변화), 덤프트럭, 조준원·핀·랜턴·윈치
- js/w_pit.js: 여러 부지 구덩이(계단식 사면·흙더미·울타리·사다리, 공사장 바닥 셰이더 aLot), 활성 부지, 걷기(GPS 반경 60m, 건물 차단, 빛나는 걷기 원·먼지·기울기), 깊이 2.2m 넘으면 사다리 출입 상태기계(ps.mode out/go/down/in/up), 투시, 3D 단면(재질별 clipping), 먼 부지 LOD(150m), 연출
- js/cutaway.js: 단면 텍스처(지층 질감·안 판 곳 어둠·발견물·지하수), 깊이 눈금·지층 알약, 아이템 아이콘
- js/audio.js: 효과음·생성형 BGM·환경음
- js/minimap.js: 원형 미니맵 + 전체 지도(Esri 위성 타일, 실패 시 도식 지도), 부지 목록, 탭 이동
- js/game.js: 저장(localStorage + Claude 아티팩트 db), 부지별 지층·부피 테이블, 굴착·발견·자동 굴착(오프라인 정산), 상점·가방·의뢰·도감·거래소, 튜토리얼 6단계, GPS watch
- js/config.js: Supabase URL·anon 키(비우면 로컬 모의 서버)
- js/net.js: 거래소·저장 서버(DD.Net, 모의/Supabase, 가격 밴드·수수료 검증)
- supabase.sql / README.md: 스키마·RPC·설정 안내
- CHECKLIST.md: 1차 완성 체크리스트(전부 완료)
- CHECKLIST2.md: 2차 개선(환경·UI·애니메이션·성능) 체크리스트
- CHECKLIST3.md: 3차 실제 위치 반영(OSM·위성·노면표시) 체크리스트. 스트릿뷰는 API 키·약관 문제로 직접 쓰지 않음
- CHECKLIST4.md: 4차 지도·거리 사진(위키미디어 공용, 참고용) 대조로 다듬기
- index.html의 디자인 토큰(--sp*, --r-*, --fs-*, --ease, --t-ui)으로 시트·버튼·카드 통일, 로딩 진행 막대·고증 팁(window.DDLoad)
- sw.js: 같은 출처는 네트워크 우선, 라이브러리·위성 타일은 캐시 우선(dd-v8)
- 저장 구조: S.sites[key]={lat,lon,V,D,spoil,mix,auto,finds,...}, key는 "lat5,lon5". S.anchor(지도 중심), S.player(마지막 위치)
## 알려진 미비점
- 1~5번(고도·서버 검증·저장 덮어쓰기·내구도 등·건물 관통)은 1차 체크리스트에서 해결. 거래소 실서버는 config.js에 키를 넣어야 동작.
- 빈 땅 채우기 건물(gen)은 실제 건물이 아니라 위성·도로로 추정한 필지다(높이·모양은 동네 유형 기본값). 위성 타일을 못 받으면 채우지 않는다.
## 테스트
python3 -m http.server 후 헤드리스 크롬(swiftshader) 390x844. 외부 지도·위성·GPS가 막히면 생성 도시·도식 지도·서울시청(37.5663,126.9779)으로 검증. 모든 js는 node --check 통과. Overpass 미러는 자주 막히거나 오류 HTML을 줌(kumi DB 오류, overpass-api.de 연결 실패) — maps.mail.ru·private.coffee가 비교적 잘 됨. 클라우드 환경은 이 호스트들을 허용 목록에 넣어야 함. 대조 검증: 게임을 직교 카메라로 위에서 찍어 OSM 표준 지도·Esri 위성 타일과 같은 축척으로 나란히 놓고 비교(서울시청·광화문·강남역·여의도·마포·마포대교). 거리 사진은 위키미디어 공용 geosearch(요청 제한 429가 잦아 간격을 두고 재시도).
