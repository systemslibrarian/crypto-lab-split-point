def adversary(oracle) -> int:
    oracle.key()
    # One key view looks like random bits for both targets, so this
    # program does not use it. A fixed guess is right in half of the
    # games, because each target is chosen with chance 1/2.
    return 0
