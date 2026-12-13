import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))

from labkit.game import SplitGame
from labkit.helpers import xor


class KitTests(unittest.TestCase):
    def test_fixture_schema_and_point_reconstruction(self):
        vectors = json.loads((ROOT / "fixtures" / "vectors.json").read_text())
        self.assertEqual(vectors["domain_size"], 16)
        self.assertEqual(vectors["targets"], [3, 12])
        for case in vectors["cases"]:
            left = bytes(case["views"][0]["share"])
            right = bytes(case["views"][1]["share"])
            joined = xor(left, right)
            self.assertEqual(joined.count(1), 1)
            self.assertEqual(joined.index(1), vectors["targets"][case["bit"]])

    def test_both_key_solution_is_exact(self):
        for bit in (0, 1):
            game = SplitGame("both-keys", bit)
            sample = game.key()
            point = xor(sample["keys"][0]["share"], sample["keys"][1]["share"]).index(1)
            answer = 0 if point == sample["targets"][0] else 1
            self.assertTrue(game.finish(answer))

    def test_one_key_constant_is_exact_half_on_paired_prior(self):
        wins = sum(SplitGame("one-key", bit).finish(0) for bit in (0, 1))
        self.assertEqual(wins, 1)

    def test_budgets_types_and_closed_state_fail_closed(self):
        game = SplitGame("both-keys", 0)
        game.key()
        with self.assertRaisesRegex(RuntimeError, "once"):
            game.key()
        with self.assertRaisesRegex(RuntimeError, "once"):
            game.finish(0)
        wrong = SplitGame("one-key", 0)
        with self.assertRaisesRegex(TypeError, "exactly integer"):
            wrong.finish(True)


if __name__ == "__main__":
    unittest.main()
