import numpy as np
import pandas as pd

from pipeline.tests.conftest import HUMAN, make_file
from pipeline.transform import build_match, folder_date, merge_split_files, normalise_time, prepare, raw_seconds

T0 = 1_770_681_600  # 2026-02-10 00:00:00 UTC


def test_raw_seconds_reads_the_integer_stored_under_the_ms_type():
    ts = pd.Series(pd.to_datetime([T0, T0 + 5], unit="ms"))
    assert raw_seconds(ts).tolist() == [T0, T0 + 5]
    assert raw_seconds(pd.Series([T0, T0 + 5])).tolist() == [T0, T0 + 5]


def test_normalise_time_starts_at_zero():
    assert normalise_time(np.array([T0 + 3, T0 + 8]), T0 + 3).tolist() == [0, 5]


def _build(*files):
    return build_match("m", [(f, prepare(f)) for f in files])


def test_match_time_is_shared_across_files_and_sorted():
    human = make_file(HUMAN, [(T0 + 10, "Position", 0, 0), (T0 + 5, "Position", 1, 1)])  # stored out of order
    bot = make_file("1429", [(T0, "BotPosition", 2, 2)])
    m = _build(human, bot)
    assert m.start == T0 and m.day == "2026-02-10"
    h = m.actors[0]
    assert h.kind == "human" and [p[0] for p in h.path] == [5, 10]
    assert m.actors[1].kind == "bot" and m.actors[1].path[0][0] == 0


def test_journey_is_cut_at_first_death_and_outcome_recorded():
    human = make_file(HUMAN, [(T0, "Position", 0, 0), (T0 + 5, "Loot", 0, 0), (T0 + 9, "BotKilled", 1, 1),
                              (T0 + 10, "Position", 2, 2), (T0 + 12, "KilledByStorm", 2, 2)])
    a = _build(human).actors[0]
    assert a.outcome == "died_bot" and a.death_t == 9 and a.end_t == 9
    assert [e[3] for e in a.events] == ["loot", "killed_by_bot"]
    assert len(a.path) == 1 and a.dropped_after_death == 2


def test_event_kinds_depend_on_whose_file_it_is():
    human = make_file(HUMAN, [(T0, "Position", 0, 0), (T0 + 1, "BotKill", 0, 0)])
    bot = make_file("1429", [(T0, "BotPosition", 0, 0), (T0 + 1, "BotKilled", 0, 0)])
    m = _build(human, bot)
    assert m.actors[0].events[0][3] == "kill_bot"
    assert m.actors[1].events[0][3] == "bot_died" and m.actors[1].outcome == "died"


def test_survivor_and_summary_counts():
    human = make_file(HUMAN, [(T0, "Position", -370, -473), (T0 + 60, "Loot", 0, 0), (T0 + 61, "BotKill", 0, 0)])
    m = _build(human)
    a = m.actors[0]
    assert a.outcome == "survived" and a.path[0][1:] == [0.0, 1.0]
    s = m.summary()
    assert (s["dur"], s["humans"], s["bots"], s["kills"], s["loot"], s["deaths"], s["survived"]) == (61, 1, 0, 1, 1, 0, 1)


def test_split_file_halves_merge_into_one_actor():
    a = make_file(HUMAN, [(T0 - 10, "Position", 0, 0)], day="February_10")
    b = make_file(HUMAN, [(T0 + 10, "Position", 1, 1)], day="February_11")
    merged = merge_split_files([(f, prepare(f)) for f in (a, b)])
    m = build_match("m", merged)
    assert len(m.actors) == 1 and len(m.actors[0].path) == 2
    assert m.folders == ["February_10", "February_11"] and m.day == "2026-02-10"


def test_match_date_is_the_earliest_folder_not_the_utc_start():
    late = make_file(HUMAN, [(T0 - 60, "Position", 0, 0)], day="February_10")  # starts Feb 9, 23:59 UTC
    assert _build(late).day == "2026-02-10"
    assert folder_date("February_14") == "2026-02-14"
