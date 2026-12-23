# Split Point Python kit

The same Challenge as on the page, on your own computer. You need Python 3.10 or newer and
nothing else.

## Start here

Work in this folder. Open a starter, write your program where it says `# TODO`, then run it:

```bash
python3 run_game.py starters/one_key.py
python3 run_game.py starters/both_keys.py --trials 200
python3 run_game.py solutions/recover_target.py --trials 20
```

`run_game.py` reads the exercise from the file name (`one_key…`, `both_keys…` or
`recover_target…`). For another file name, add `--exercise one-key` or `--exercise both-keys`.
`--trials` is the number of games (1 to 1000, default 100). With 20 games or fewer, every game
is printed.

## The game

A distributed point function (DPF) hides one secret index, the target, in two keys: one key for
each server. Each server expands its key into a share: one bit for every index 0 to 15. The two
shares together give 1 at the target and 0 at every other index.

Each game picks target 3 or target 12, each with chance 1/2, and makes two new keys. Your program
is one function:

```python
def adversary(oracle) -> int:
```

- It may call `oracle.key()` once, with no argument.
- `oracle.key()` returns a dict: `"domain_size"` is 16, `"targets"` is `[3, 12]`, and `"keys"` is a
  list of key views. A key view is a dict with `"party"` (0 or 1), `"serialized"` (the key itself,
  86 bytes) and `"share"` (16 bytes: the 0 or 1 that this key gives at each index 0 to 15).
- It must return `0` for target 3 or `1` for target 12 (`True` and `False` count as 1 and 0, as on
  the page).

The two exercises:

- **one-key** (One server: distinguish the target). `"keys"` has one key view: the key and share
  of server 0. Before you run: what success rate do you expect from a program that always returns
  0? Can a program that looks at this one key do much better?
- **both-keys** (Colluding servers: recover the target). `"keys"` has two key views: server 0
  first, then server 1, as if the two servers shared what they know. Before you run: what success
  rate can a program reach that uses both shares?

A second call, an argument, another return value, an error or more than 4 seconds stops the
whole run with an error, even when your program catches the error. Such a game is never counted
as a loss.

## What `run_game.py` prints

For a batch: the number of correct targets, the success rate, the signed advantage
(2 × success rate − 1) with its Wilson 95% interval, and how often you returned 0 and 1 for each
target. These are the numbers the page shows. A batch is a sample, not a proof.

## What is in the kit

- `starters/`: `one_key.py` and `both_keys.py`, the starters shown on the page.
- `solutions/`: `recover_target.py` (both-keys) and `one_key_baseline.py` (one-key), the worked
  programs shown on the page.
- `run_game.py`: runs your program in a separate Python process, as the page runs it in a
  separate worker. Your program gets an `oracle` with the one method `key` and nothing else. The
  helpers `hex`, `xor`, `blocks`, `concat`, `equal`, `complement` and `fill` are in scope, as on
  the page.
- `oracle.py` and `labkit/game.py`: the game, with the page's rules and words.
- `labkit/dpf.py`: the lab's DPF (the same steps as the page's TypeScript), and `labkit/aes.py`:
  a small AES-128 in plain Python, because the standard library has none. Both are for this
  classroom game only: slow and not protected against timing attacks.
- `fixtures/dpf-keys.json`: two real keys for each target, made from fixed seeds with the
  `cryptography` package and a separate program, and the published AES test vectors from FIPS 197
  and NIST SP 800-38A. The kit and the page's TypeScript tests both reproduce them.
  `fixtures/vectors.json` is an older fixture that only fixes the shape of a key view; it does not
  hold real keys.
- `tests/test_kit.py`: run `python3 -m unittest discover -s tests` in this folder.
