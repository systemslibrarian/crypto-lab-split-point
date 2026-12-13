from labkit.game import SplitGame


def new_game(exercise="both-keys", bit=None):
    """Create the same public key-view game used by the browser Challenge."""
    return SplitGame(exercise=exercise, bit=bit)
