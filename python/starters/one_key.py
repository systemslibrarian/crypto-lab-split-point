def adversary(oracle) -> int:
    sample = oracle.key()          # call key() once, with no argument
    view = sample["keys"][0]       # the only key view: what server 0 sees
    share = view["share"]          # 16 bytes, one 0 or 1 for each index 0 to 15
    # TODO: decide from this one view whether the target is 3 (return 0) or 12 (return 1).
    _ = share
    return 0
