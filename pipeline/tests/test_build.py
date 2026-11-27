import json

from pipeline.build import run
from pipeline.config import HEAT_GRID
from pipeline.tests.conftest import HUMAN, FakeSource, make_file
from pipeline.writers import HeatmapWriter, IndexWriter, MatchWriter

T0 = 1_770_681_600


def test_end_to_end_with_in_memory_source(tmp_path):
    files = [
        make_file(HUMAN, [(T0, "Position", 80, -23), (T0 + 5, "Position", 80, -23), (T0 + 7, "KilledByStorm", 80, -23)]),
        make_file("1429", [(T0, "BotPosition", 80, -23)]),
        make_file(HUMAN, [(T0 + 86_400, "Position", 0, 0)], match="other", map_id="Lockdown", day="February_11"),
    ]
    report = run(FakeSource(files), tmp_path, [IndexWriter(), MatchWriter(), HeatmapWriter()])
    assert (report.files, report.matches, report.name_mismatches) == (3, 2, [])

    index = json.loads((tmp_path / "index.json").read_text())
    assert index["days"] == ["2026-02-10", "2026-02-11"]
    assert [m["map"] for m in index["matches"]] == ["AmbroseValley", "Lockdown"]
    assert index["matches"][0]["storm"] == 1

    match = json.loads((tmp_path / "matches" / f"{index['matches'][0]['id']}.json").read_text())
    assert [a["kind"] for a in match["actors"]] == ["human", "bot"]

    heat = json.loads((tmp_path / "heatmaps" / "AmbroseValley.json").read_text())
    centre = (HEAT_GRID // 2) * HEAT_GRID + HEAT_GRID // 2  # (80, -23) is the map centre
    day = heat["days"]["2026-02-10"]
    assert day["traffic_human"] == [[centre, 2]] and day["traffic_bot"] == [[centre, 1]]
    assert day["storm"] == [[centre, 1]] and day["kills"] == []
