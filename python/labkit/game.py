"""The Split Point Challenge game for the kit.

The same rules, limits and words as the page (src/split-challenge.ts). Every
game draws a fresh fair bit and two fresh root seeds with `secrets`, makes the
two keys with labkit.dpf (the lab's DPF, with the same AES-128-CTR steps), and
expands each key into its share. run_game.py keeps the game in its own process:
your program only sees what oracle.key() returns.
"""

import secrets
from collections import namedtuple

from . import dpf

EXERCISES = ("one-key", "both-keys")
DOMAIN_BITS = 4
DOMAIN_SIZE = 2 ** DOMAIN_BITS
TARGETS = (3, 12)

# The page's own words.
NO_ARGUMENT = "key takes no argument."
ONCE = "key may be called once."
CLOSED = "This game is already closed."
ANSWER = "Return exactly integer 0 or 1."

Outcome = namedtuple("Outcome", "won title detail bit guess")


class GameError(Exception):
    """A broken rule. It ends the game as an error, never as a win or a loss."""


def _no_argument(raw):
    """oracle.key() arrives as an empty list, as on the page; None is accepted too."""
    return raw is None or (type(raw) is list and len(raw) == 0)


class SplitGame:
    def __init__(self, exercise="both-keys", bit=None, random_bytes=secrets.token_bytes):
        if exercise not in EXERCISES:
            raise ValueError("exercise must be one-key or both-keys")
        if bit is None:
            bit = secrets.randbits(1)
        if type(bit) is not int or bit not in (0, 1):
            raise ValueError("bit must be 0 or 1")
        keys = dpf.generate(TARGETS[bit], DOMAIN_BITS, random_bytes)
        views = [(key["party"], dpf.serialize_key(key), dpf.evaluate_all(key)) for key in keys]
        lit = [index for index in range(DOMAIN_SIZE) if views[0][2][index] ^ views[1][2][index]]
        if lit != [TARGETS[bit]]:
            raise RuntimeError("Challenge keys do not reconstruct the selected public target.")
        self._exercise = exercise
        self._bit = bit
        self._views = views
        self._calls = 0
        self._closed = False
        self._failure = None

    def _fail(self, message):
        if self._failure is None:
            self._failure = GameError(message)
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def key(self, raw=None):
        """key() -> dict with domain_size, targets and keys (one key view, or both)."""
        self._check_open()
        if not _no_argument(raw):
            self._fail(NO_ARGUMENT)
        if self._calls >= 1:
            self._fail(ONCE)
        self._calls += 1
        shown = self._views[:1] if self._exercise == "one-key" else self._views
        return {
            "domain_size": DOMAIN_SIZE,
            "targets": list(TARGETS),
            "keys": [{"party": party, "serialized": serialized, "share": share} for party, serialized, share in shown],
        }

    def finish(self, answer):
        """Score the answer once and close the game."""
        self._check_open()
        if type(answer) is not int or answer not in (0, 1):
            self._fail(ANSWER)
        self._closed = True
        won = answer == self._bit
        return Outcome(
            won=won,
            title="Correct target" if won else "Incorrect target",
            detail=f"You returned {answer} (target {TARGETS[answer]}). The selected target was {TARGETS[self._bit]}.",
            bit=self._bit,
            guess=answer,
        )
