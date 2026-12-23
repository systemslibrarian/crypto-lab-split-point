"""The game of this kit: create_game() makes one fresh game, as the page does for every game.

run_game.py calls create_game() and keeps the game in its own process. Your
program only gets an oracle with one method, key.
"""

from labkit.game import ANSWER, CLOSED, EXERCISES, NO_ARGUMENT, ONCE, TARGETS, GameError, Outcome, SplitGame


def create_game(exercise="both-keys"):
    """A fresh game: a new fair choice of target, two new root seeds, two new keys."""
    return SplitGame(exercise)


def new_game(exercise="both-keys", bit=None):
    """The older name, kept for programs that used it. bit fixes the target for a test."""
    return SplitGame(exercise, bit=bit)


__all__ = ["ANSWER", "CLOSED", "EXERCISES", "NO_ARGUMENT", "ONCE", "TARGETS", "GameError", "Outcome", "SplitGame", "create_game", "new_game"]
