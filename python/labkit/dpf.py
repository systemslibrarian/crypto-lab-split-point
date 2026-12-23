"""The lab's two-party tree DPF in plain Python, for this classroom game only.

The same steps as the page's TypeScript (src/dpf/prg.ts, gen.ts, eval.ts and
serialize.ts): each 16-byte seed is expanded with AES-128-CTR (counter block 0)
into a left seed, a left control bit, a right seed and a right control bit; a
leaf seed gives one output bit with the counter block 80 00 .. 00. So a key made
here has the same 86-byte layout as a key made on the page, and the same seeds
give the same key. tests/test_kit.py checks this against fixtures/dpf-keys.json.
"""

import secrets

from .aes import ctr_keystream

SECURITY_BYTES = 16
_ZERO_COUNTER = bytes(16)
_LEAF_COUNTER = bytes([0x80]) + bytes(15)


def _xor(left, right):
    return bytes(a ^ b for a, b in zip(left, right))


def expand_seed(seed):
    """(left seed, left control bit, right seed, right control bit)."""
    stream = ctr_keystream(seed, _ZERO_COUNTER, 34)
    return stream[0:16], stream[16] & 1, stream[17:33], stream[33] & 1


def leaf_bit(seed):
    return ctr_keystream(seed, _LEAF_COUNTER, 1)[0] & 1


def generate(alpha, domain_bits, random_bytes=secrets.token_bytes):
    """Two keys, as dicts, for the point function that is 1 only at alpha.

    random_bytes(16) is called twice: first for party 0's root seed, then for party 1's.
    """
    if not 4 <= domain_bits <= 16 or not 0 <= alpha < 2 ** domain_bits:
        raise ValueError("alpha or domain_bits is out of range.")
    roots = [bytes(random_bytes(SECURITY_BYTES)), bytes(random_bytes(SECURITY_BYTES))]
    if any(len(root) != SECURITY_BYTES for root in roots):
        raise ValueError("The random source returned a seed of the wrong length.")
    states = [(roots[0], 0), (roots[1], 1)]
    words = []
    for level in range(domain_bits):
        direction = (alpha >> (domain_bits - level - 1)) & 1
        expanded = [expand_seed(states[0][0]), expand_seed(states[1][0])]
        lose = 2 if direction == 0 else 0  # index of the seed on the side away from alpha
        word = (
            _xor(expanded[0][lose], expanded[1][lose]),
            expanded[0][1] ^ expanded[1][1] ^ direction ^ 1,
            expanded[0][3] ^ expanded[1][3] ^ direction,
        )
        words.append(word)
        keep = 0 if direction == 0 else 2
        next_states = []
        for (seed, control), parts in zip(states, expanded):
            child_seed, child_bit = parts[keep], parts[keep + 1]
            if control:
                child_seed = _xor(child_seed, word[0])
                child_bit ^= word[1] if direction == 0 else word[2]
            next_states.append((child_seed, child_bit))
        states = next_states
    final = 1 ^ leaf_bit(states[0][0]) ^ leaf_bit(states[1][0])
    return [
        {"party": party, "domain_bits": domain_bits, "root_seed": roots[party], "words": list(words), "final": final}
        for party in (0, 1)
    ]


def serialize_key(key):
    """The page's layout: 1 header byte, the root seed, 17 bytes per level, 1 final byte."""
    out = bytearray([(key["party"] << 7) | key["domain_bits"]])
    out += key["root_seed"]
    for seed, left, right in key["words"]:
        out += seed + bytes([left | (right << 1)])
    out.append(key["final"])
    return bytes(out)


def deserialize_key(data):
    data = bytes(data)
    domain_bits = data[0] & 0x1F
    if data[0] & 0x60 or not 4 <= domain_bits <= 16 or len(data) != 18 + 17 * domain_bits:
        raise ValueError("This is not a serialized Split Point key.")
    words = []
    offset = 1 + SECURITY_BYTES
    for _ in range(domain_bits):
        control = data[offset + SECURITY_BYTES]
        if control > 3:
            raise ValueError("A correction control byte is out of range.")
        words.append((data[offset:offset + SECURITY_BYTES], control & 1, control >> 1))
        offset += SECURITY_BYTES + 1
    if data[offset] > 1:
        raise ValueError("The final correction is not a bit.")
    return {"party": data[0] >> 7, "domain_bits": domain_bits, "root_seed": data[1:17], "words": words, "final": data[offset]}


def evaluate_all(key):
    """The key's share: one output bit for every index, as bytes of 0 and 1."""
    frontier = [(key["root_seed"], key["party"])]
    for seed_word, left_word, right_word in key["words"]:
        next_frontier = []
        for seed, control in frontier:
            left_seed, left_bit, right_seed, right_bit = expand_seed(seed)
            if control:
                left_seed, left_bit = _xor(left_seed, seed_word), left_bit ^ left_word
                right_seed, right_bit = _xor(right_seed, seed_word), right_bit ^ right_word
            next_frontier += [(left_seed, left_bit), (right_seed, right_bit)]
        frontier = next_frontier
    return bytes(leaf_bit(seed) ^ (control & key["final"]) for seed, control in frontier)
