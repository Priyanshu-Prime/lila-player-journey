import pandas as pd
import pytest

from pipeline.transform import ActorClassifier
from pipeline.tests.conftest import HUMAN


@pytest.mark.parametrize("user,events,expected", [
    (HUMAN, ["Position", "Loot"], "human"),
    ("1429", ["BotPosition", "BotKill"], "bot"),
    ("1429", ["Position", "Loot"], "human"),        # numeric-id human (DATA_AUDIT #3): behaviour wins
    (HUMAN, ["BotPosition"], "bot"),                # behaviour wins over id format too
    (HUMAN, ["Loot"], "human"),                     # no movement: fall back to id format
    ("1429", ["BotKilled"], "bot"),
])
def test_classify(user, events, expected):
    assert ActorClassifier.classify(user, pd.Series(events)) == expected
