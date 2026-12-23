def adversary(oracle) -> int:
    sample = oracle.key()                # call key() once, with no argument
    left = sample["keys"][0]["share"]    # server 0's share: 16 bytes, each 0 or 1
    right = sample["keys"][1]["share"]   # server 1's share
    # TODO: use both shares to find the target index.
    # Return 0 for target 3 or 1 for target 12.
    _ = (left, right)
    return 0
