import json
import secrets
from pathlib import Path


_VECTORS = json.loads((Path(__file__).parent.parent / "fixtures" / "vectors.json").read_text())


class SplitGame:
    def __init__(self, exercise="both-keys", bit=None):
        if exercise not in ("one-key", "both-keys"):
            raise ValueError("exercise must be one-key or both-keys")
        if bit is None:
            bit = secrets.randbelow(2)
        if type(bit) is not int or bit not in (0, 1):
            raise TypeError("bit must be exact integer 0 or 1")
        self.exercise = exercise
        self.bit = bit
        self.calls = 0
        self.closed = False
        self.failure = None

    def _check(self):
        if self.failure is not None:
            raise self.failure
        if self.closed:
            raise RuntimeError("This game is already closed.")

    def key(self, *args):
        self._check()
        if args:
            self.failure = TypeError("key takes no argument.")
            raise self.failure
        if self.calls >= 1:
            self.failure = RuntimeError("key may be called once.")
            raise self.failure
        self.calls += 1
        case = _VECTORS["cases"][self.bit]
        count = 1 if self.exercise == "one-key" else 2
        views = []
        for view in case["views"][:count]:
            views.append({
                "party": view["party"],
                "serialized": bytes.fromhex(view["serialized_hex"]),
                "share": bytes(view["share"]),
            })
        return {
            "domain_size": _VECTORS["domain_size"],
            "targets": list(_VECTORS["targets"]),
            "keys": views,
        }

    def finish(self, answer):
        self._check()
        if type(answer) is not int or answer not in (0, 1):
            self.failure = TypeError("Return exactly integer 0 or 1.")
            raise self.failure
        self.closed = True
        return answer == self.bit
