# art-gen — Pandora 도트 그림 생성기

`people.js`·`artpack.js` 는 여기서 만든다 (Python 3 + Pillow, Node).

    cd art-gen
    python3 export_people.py           # 주민 템플릿·초상화 레이어 → people_data.json
    python3 build.py                   # 시트 PNG + atlas.json → ../../art-pack/ (OUT_DIR)
    # 그다음 people_core.js 의 /*__PEOPLE_DATA__*/ 자리에 people_data.json 을 넣으면 people.js,
    # artpack_template.js 의 ATLAS/SRC 를 새 atlas·PNG(data URI)로 바꾸면 artpack.js 가 된다.

- `chars.py` 16×24 걷기 스프라이트 템플릿(4방향×3프레임)과 꾸밈 겹침
- `portrait_layers.py` 32×32 초상화를 색을 바꿔 칠할 수 있는 레이어로 나눔
- `tiles.py` `eras.py` `town.py` 계절 지형·시대별 건물·마을 색 지붕 집 · `ui.py` 창·아이콘·말풍선
