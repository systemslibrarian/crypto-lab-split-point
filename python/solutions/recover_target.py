def adversary(oracle) -> int:
    sample = oracle.key()
    left = sample["keys"][0]["share"]    # server 0's share
    right = sample["keys"][1]["share"]   # server 1's share
    # The two shares are equal at every index except the target index.
    # So their XOR has exactly one 1, and it is at the target index.
    point = xor(left, right).index(1)
    return 0 if point == sample["targets"][0] else 1
