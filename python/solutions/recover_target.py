from labkit.helpers import xor


def adversary(oracle) -> int:
    sample = oracle.key()
    left = sample["keys"][0]["share"]
    right = sample["keys"][1]["share"]
    point = xor(left, right).index(1)
    return 0 if point == sample["targets"][0] else 1
