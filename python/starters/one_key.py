def adversary(oracle) -> int:
    sample = oracle.key()
    key_view = sample["keys"][0]
    # TODO: guess which public target produced this one-server view.
    _ = key_view
    return 0
