def adversary(oracle) -> int:
    sample = oracle.key()
    left = sample["keys"][0]["share"]
    right = sample["keys"][1]["share"]
    # TODO: XOR the evaluated shares and identify the lit target.
    _ = (left, right)
    return 0
