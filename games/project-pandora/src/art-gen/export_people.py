import json
from chars import frame_rows, STYLES, SHADE_ROLES
from portrait_layers import export_layers, ROLES, OPS
data = {"frames": {}, "styles": {}, "shade": SHADE_ROLES}
for d in ("down", "up", "left"):
    for ph in range(3):
        data["frames"][f"{d}{ph}"] = frame_rows(d, ph)
for k, v in STYLES.items():
    if k in ("spiky_band",): continue
    data["styles"][k] = {d: [[r if r is not None else None for r in ov] for ov in lst] for d, lst in v.items()}
layers, codes = export_layers()
data["portrait"] = {"layers": layers, "codes": codes, "roles": ROLES, "ops": OPS}
s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
open("people_data.json", "w").write(s)
print(len(s), "bytes;", len(codes), "codes;", len(layers), "layers")
