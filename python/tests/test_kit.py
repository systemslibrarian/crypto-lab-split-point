import gc
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))

import oracle as kit  # noqa: E402
import run_game  # noqa: E402
from labkit import aes, dpf  # noqa: E402
from labkit.game import SplitGame, GameError  # noqa: E402
from labkit.helpers import xor  # noqa: E402

VECTORS = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
KEYS = json.loads((ROOT / "fixtures" / "dpf-keys.json").read_text(encoding="utf-8"))
SOLUTION = (ROOT / "solutions" / "recover_target.py").read_text(encoding="utf-8")
BASELINE = (ROOT / "solutions" / "one_key_baseline.py").read_text(encoding="utf-8")
ONE_KEY_STARTER = (ROOT / "starters" / "one_key.py").read_text(encoding="utf-8")
BOTH_KEYS_STARTER = (ROOT / "starters" / "both_keys.py").read_text(encoding="utf-8")
# The solution with its idea removed: it looks at one share only. find() gives -1
# when that share has no 1 at all (chance 2^-16), where index() would stop the game.
CONTROL = SOLUTION.replace('point = xor(left, right).index(1)', 'point = right.find(1)')


def seeds(bit):
    """The fixture's two root seeds for this target, in the order the game draws them."""
    values = iter(bytes.fromhex(seed) for seed in KEYS["cases"][bit]["root_seeds"])
    return lambda length: next(values)


def program(body):
    lines = "\n".join(f"    {line}" for line in body.splitlines())
    return f"def adversary(oracle) -> int:\n{lines}\n"


def play(source, game, time_limit=run_game.TIME_LIMIT):
    with run_game.Runner(source, time_limit=time_limit) as runner:
        return runner.play(game)


def stopped(source, game, time_limit=run_game.TIME_LIMIT):
    try:
        play(source, game, time_limit)
    except run_game.GameStopped as stop:
        return str(stop)
    raise AssertionError("the game was scored, but it should have stopped")


class Fixtures(unittest.TestCase):
    def test_aes_matches_published_vectors(self):
        self.assertEqual(len(KEYS["aes128"]), 2)
        for vector in KEYS["aes128"]:
            round_keys = aes.expand_key(bytes.fromhex(vector["key"]))
            self.assertEqual(aes.encrypt_block(round_keys, bytes.fromhex(vector["plaintext"])).hex(), vector["ciphertext"])
        # CTR: the counter is a 128-bit big-endian number, and the stream is cut to length.
        first = KEYS["aes128"][1]
        stream = aes.ctr_keystream(bytes.fromhex(first["key"]), bytes.fromhex(first["plaintext"]), 20)
        self.assertEqual(stream[:16].hex(), first["ciphertext"])
        self.assertEqual(len(stream), 20)

    def test_dpf_reproduces_independent_keys_and_shares(self):
        self.assertEqual(KEYS["domain_bits"], 4)
        for case in KEYS["cases"]:
            keys = dpf.generate(case["alpha"], 4, seeds(case["bit"]))
            for key, view in zip(keys, case["views"]):
                self.assertEqual(key["party"], view["party"])
                self.assertEqual(dpf.serialize_key(key).hex(), view["serialized_hex"])
                self.assertEqual(list(dpf.evaluate_all(key)), view["share"])
                parsed = dpf.deserialize_key(bytes.fromhex(view["serialized_hex"]))
                self.assertEqual(list(dpf.evaluate_all(parsed)), view["share"])
            joined = xor(bytes(case["views"][0]["share"]), bytes(case["views"][1]["share"]))
            self.assertEqual([index for index, value in enumerate(joined) if value], [case["alpha"]])

    def test_adapter_fixture_schema_and_point_reconstruction(self):
        self.assertEqual(VECTORS["domain_size"], 16)
        self.assertEqual(VECTORS["targets"], [3, 12])
        for case in VECTORS["cases"]:
            joined = xor(bytes(case["views"][0]["share"]), bytes(case["views"][1]["share"]))
            self.assertEqual(joined.count(1), 1)
            self.assertEqual(joined.index(1), VECTORS["targets"][case["bit"]])


class Game(unittest.TestCase):
    def test_contract_and_what_key_returns(self):
        self.assertEqual(kit.EXERCISES, ("one-key", "both-keys"))
        self.assertEqual(kit.TARGETS, (3, 12))
        for bit in (0, 1):
            case = KEYS["cases"][bit]
            one = SplitGame("one-key", bit, seeds(bit)).key()
            self.assertEqual(set(one), {"domain_size", "targets", "keys"})
            self.assertEqual((one["domain_size"], one["targets"]), (16, [3, 12]))
            self.assertEqual(len(one["keys"]), 1)
            self.assertEqual(one["keys"][0], {
                "party": 0,
                "serialized": bytes.fromhex(case["views"][0]["serialized_hex"]),
                "share": bytes(case["views"][0]["share"]),
            })
            both = SplitGame("both-keys", bit, seeds(bit)).key()
            self.assertEqual([view["party"] for view in both["keys"]], [0, 1])
            for view, expected in zip(both["keys"], case["views"]):
                self.assertEqual(view["serialized"].hex(), expected["serialized_hex"])
                self.assertEqual(len(view["serialized"]), 86)
                self.assertEqual(list(view["share"]), expected["share"])

    def test_every_game_is_fresh(self):
        games = [SplitGame("both-keys") for _ in range(64)]
        bits = {game._bit for game in games}
        self.assertEqual(bits, {0, 1})  # fails with chance 2^-63
        roots = {view["serialized"][1:17] for game in games for view in game.key()["keys"]}
        self.assertEqual(len(roots), 128)
        self.assertNotEqual(kit.create_game()._views, kit.create_game()._views)

    def test_win_rule_titles_and_details(self):
        for bit in (0, 1):
            game = SplitGame("one-key", bit, seeds(bit))
            game.key()
            won = game.finish(bit)
            self.assertEqual(tuple(won), (True, "Correct target", f"You returned {bit} (target {(3, 12)[bit]}). The selected target was {(3, 12)[bit]}.", bit, bit))
            game = SplitGame("both-keys", bit, seeds(bit))
            lost = game.finish(1 - bit)
            self.assertEqual(tuple(lost), (False, "Incorrect target", f"You returned {1 - bit} (target {(3, 12)[1 - bit]}). The selected target was {(3, 12)[bit]}.", bit, 1 - bit))

    def test_key_arguments_limit_and_closed_game(self):
        for raw in (None, []):
            self.assertEqual(len(SplitGame("both-keys", 0, seeds(0)).key(raw)["keys"]), 2)
        for raw in (0, 1, "", b"", [0], {}, [[]]):
            game = SplitGame("one-key", 0, seeds(0))
            with self.assertRaisesRegex(GameError, "^key takes no argument.$"):
                game.key(raw)
            with self.assertRaisesRegex(GameError, "^key takes no argument.$"):
                game.key()  # the first broken rule stays
            with self.assertRaisesRegex(GameError, "^key takes no argument.$"):
                game.finish(0)
        game = SplitGame("both-keys", 1, seeds(1))
        game.key()
        with self.assertRaisesRegex(GameError, "^key may be called once.$"):
            game.key()
        with self.assertRaisesRegex(GameError, "^key may be called once.$"):
            game.finish(1)
        game = SplitGame("both-keys", 1, seeds(1))
        game.finish(1)
        for action in (game.key, lambda: game.finish(1)):
            with self.assertRaisesRegex(GameError, "^This game is already closed.$"):
                action()

    def test_answers_must_be_exact_bits(self):
        for answer in (True, False, 2, -1, "1", None, 1.0, [1]):
            game = SplitGame("one-key", 1, seeds(1))
            with self.assertRaisesRegex(GameError, "^Return exactly integer 0 or 1.$"):
                game.finish(answer)
            with self.assertRaisesRegex(GameError, "^Return exactly integer 0 or 1.$"):
                game.finish(1)

    def test_a_wrong_construction_is_refused(self):
        with self.assertRaises(ValueError):
            SplitGame("three-keys")
        with self.assertRaisesRegex(ValueError, "wrong length"):
            SplitGame("both-keys", 0, lambda length: bytes(15))
        drawn = []
        SplitGame("both-keys", 0, lambda length: drawn.append(length) or bytes([len(drawn)]) * length)
        self.assertEqual(drawn, [16, 16])  # two root seeds per game, from the game's random source


class Runner(unittest.TestCase):
    def test_solution_starters_baseline_and_control(self):
        for bit in (0, 1):
            outcome = play(SOLUTION, SplitGame("both-keys", bit, seeds(bit)))
            self.assertEqual((outcome.won, outcome.guess), (True, bit))
            for starter in (ONE_KEY_STARTER, BASELINE):
                self.assertEqual(play(starter, SplitGame("one-key", bit, seeds(bit))).guess, 0)
            self.assertEqual(play(BOTH_KEYS_STARTER, SplitGame("both-keys", bit, seeds(bit))).guess, 0)
        for starter in (ONE_KEY_STARTER, BOTH_KEYS_STARTER):
            self.assertEqual(starter.count("# TODO"), 1)
            self.assertNotIn("xor", starter)
        self.assertNotEqual(CONTROL, SOLUTION)
        with run_game.Runner(CONTROL) as runner:
            wins = sum(runner.play(kit.create_game("both-keys")).won for _ in range(60))
        self.assertGreater(wins, 12)  # one share alone is right about half the time;
        self.assertLess(wins, 48)     # these bounds fail with chance below 10^-5

    def test_one_key_view_is_refused_by_the_both_key_program(self):
        message = stopped(SOLUTION, SplitGame("one-key", 0, seeds(0)))
        self.assertIn("IndexError", message)

    def test_the_program_gets_only_key(self):
        for body, message in [
            ("return oracle._bit", "The oracle has no method '_bit'. This game offers: key."),
            ("return oracle.bit", "The oracle has no method 'bit'. This game offers: key."),
            ("return oracle.finish(1)", "The oracle has no method 'finish'. This game offers: key."),
            ("oracle._bit = 1\nreturn 1", "The oracle is read-only."),
            ("return 0 if dir(oracle) == ['key'] and repr(oracle) == '<oracle: key>' else 2", None),
        ]:
            if message is None:
                self.assertEqual(play(program(body), SplitGame("one-key", 0, seeds(0))).guess, 0)
            else:
                self.assertTrue(stopped(program(body), SplitGame("one-key", 1, seeds(1))).endswith(message))

    def test_the_game_is_not_in_the_program_process(self):
        search = program(
            "import gc, sys\n"
            "oracle.key()\n"
            "for value in gc.get_objects():\n"
            "    try:\n"
            "        fields = value if isinstance(value, dict) else getattr(value, '__dict__', None)\n"
            "    except Exception:\n"
            "        fields = None\n"
            "    if type(value).__name__ == 'SplitGame' or (isinstance(fields, dict) and isinstance(fields.get('_bit'), int) and isinstance(fields.get('_views'), list)):\n"
            "        raise RuntimeError('found the game')\n"
            "frame = sys._getframe()\n"
            "while frame is not None:\n"
            "    if any(type(v).__name__ == 'SplitGame' for v in frame.f_locals.values()):\n"
            "        raise RuntimeError('found the game')\n"
            "    frame = frame.f_back\n"
            "return 1"
        )
        self.assertTrue(play(search, SplitGame("one-key", 1, seeds(1))).won)
        # The same search does find a game that lives in the searching process.
        here = SplitGame("one-key", 1, seeds(1))
        self.assertTrue(any(type(value).__name__ == "SplitGame" for value in gc.get_objects()))
        fields = [getattr(value, "__dict__", None) for value in gc.get_objects() if type(value) is SplitGame]
        self.assertTrue(any(isinstance(field.get("_bit"), int) and isinstance(field.get("_views"), list) for field in fields))
        del here

    def test_page_conversions(self):
        self.assertTrue(play(program("oracle.key(None)\nreturn True"), SplitGame("one-key", 1, seeds(1))).won)
        self.assertTrue(play(program("oracle.key([])\nreturn False"), SplitGame("one-key", 0, seeds(0))).won)
        self.assertTrue(play(program("oracle.key(())\nreturn 0"), SplitGame("one-key", 0, seeds(0))).won)
        reply = program(
            "s = oracle.key()\n"
            "v = s['keys'][0]\n"
            "ok = type(s) is dict and s['targets'] == [3, 12] and type(v['share']) is bytes and len(v['serialized']) == 86\n"
            "return 1 if ok else 0"
        )
        self.assertTrue(play(reply, SplitGame("both-keys", 1, seeds(1))).won)

    def test_refusals_end_the_game_even_when_caught(self):
        cases = [
            ("oracle.key()\ntry:\n    oracle.key()\nexcept Exception:\n    pass\nreturn 1", "key may be called once."),
            ("try:\n    oracle.key(1)\nexcept Exception:\n    pass\nreturn 1", "key takes no argument."),
            # The game ends at the refusal: the program does not run on after it.
            ("try:\n    oracle.key(1)\nexcept Exception:\n    pass\nwhile True:\n    pass", "key takes no argument."),
            ("oracle.key(b'')\nreturn 1", "key takes no argument."),
            ("oracle.key(0, 1)\nreturn 1", "key takes no argument."),
            ("try:\n    oracle.key(2 ** 60)\nexcept Exception:\n    pass\nreturn 1", "is too large to send"),
            ("return 1.0", "adversary(oracle) must return the number 0 or 1."),
            ("return 2", "adversary(oracle) must return the number 0 or 1."),
            ("return '1'", "adversary(oracle) must return the number 0 or 1."),
            ("pass", "finished without returning anything"),
            ("raise ValueError('student test failure')", "Line 2: ValueError: student test failure"),
            ("raise SystemExit(0)", "SystemExit"),
        ]
        for body, message in cases:
            self.assertIn(message, stopped(program(body), SplitGame("both-keys", 1, seeds(1))), body)

    def test_async_programs_must_await(self):
        awaited = "async def adversary(oracle) -> int:\n    s = await oracle.key()\n    return 1\n"
        self.assertTrue(play(awaited, SplitGame("one-key", 1, seeds(1))).won)
        forgot = "async def adversary(oracle) -> int:\n    oracle.key()\n    return 1\n"
        self.assertIn("Await every oracle.key call", stopped(forgot, SplitGame("one-key", 1, seeds(1))))

    def test_time_limit(self):
        self.assertEqual(run_game.TIME_LIMIT, 4.0)  # as on the page
        started = time.monotonic()
        self.assertIn("took longer than 0.5 seconds", stopped(program("while True:\n    pass"), SplitGame("one-key", 0, seeds(0)), time_limit=0.5))
        self.assertLess(time.monotonic() - started, 3.5)

    def test_summary_counts_both_worlds(self):
        def outcome(bit, guess):
            return SplitGame("one-key", bit, seeds(bit)).finish(guess)

        lines = run_game.summary("one-key", [outcome(1, 1), outcome(1, 1), outcome(0, 0), outcome(0, 1)])
        self.assertEqual(lines[0], "one-key: 3/4 correct targets, success rate 75.00%")
        self.assertTrue(lines[1].startswith("signed advantage 2 x success - 1 = +0.5000"))
        self.assertIn("bit 1: 2 games, guess 0 in 0, guess 1 in 2", lines)
        self.assertIn("bit 0: 2 games, guess 0 in 1, guess 1 in 1", lines)

    def test_run_game_as_a_command(self):
        def command(*arguments):
            return subprocess.run(
                [sys.executable, str(ROOT / "run_game.py"), *arguments],
                capture_output=True, text=True, cwd=tempfile.gettempdir(), timeout=120,
                env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
            )

        solution = str(ROOT / "solutions" / "recover_target.py")
        result = command(solution, "--trials", "12")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("both-keys: 12/12 correct targets, success rate 100.00%", result.stdout)
        self.assertEqual(result.stdout.count("WIN "), 12)
        starter = command(str(ROOT / "starters" / "one_key.py"), "--trials", "30")
        self.assertEqual(starter.returncode, 0, starter.stderr)
        self.assertTrue(starter.stdout.startswith("one-key: "), starter.stdout)
        self.assertIn("guess 1 in 0", starter.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text(program("oracle.key()\nreturn oracle.bit"), encoding="utf-8")
            refused = command(str(cheat), "--exercise", "one-key", "--trials", "3")
            unnamed = command(str(cheat), "--trials", "3")
        self.assertEqual(refused.returncode, 1)
        self.assertIn("game 1 stopped: Line 3: AttributeError: The oracle has no method 'bit'", refused.stdout)
        self.assertIn("never counted as a loss", refused.stdout)
        self.assertIn("Add --exercise", unnamed.stderr)
        self.assertNotEqual(command(solution, "--trials", "0").returncode, 0)


if __name__ == "__main__":
    unittest.main()
