"""AES-128 encryption in plain Python, for this classroom game only.

The page makes its DPF keys with AES-128-CTR from @noble/ciphers. Python's
standard library has no AES, so the kit carries this small version. It only
encrypts (CTR mode never decrypts a block), it is slow, and it makes no attempt
to resist timing attacks. Never use it to protect real data.

tests/test_kit.py checks it against FIPS 197 Appendix C.1 and NIST SP 800-38A
F.5.1 (in fixtures/dpf-keys.json).
"""


def _xtime(value):
    value <<= 1
    return (value ^ 0x11B) if value & 0x100 else value


def _make_sbox():
    # Powers of the generator 3 list every nonzero byte; they give each byte's inverse.
    power, log = [0] * 255, [0] * 256
    value = 1
    for exponent in range(255):
        power[exponent], log[value] = value, exponent
        value ^= _xtime(value)
    sbox = []
    for value in range(256):
        inverse = power[(255 - log[value]) % 255] if value else 0
        result = inverse
        for shift in range(1, 5):
            result ^= ((inverse << shift) | (inverse >> (8 - shift))) & 0xFF
        sbox.append(result ^ 0x63)
    return sbox


SBOX = _make_sbox()
_DOUBLE = [_xtime(value) for value in range(256)]
_ROUND_CONSTANTS = (0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1B, 0x36)


def expand_key(key):
    """The 11 round keys of AES-128, each a list of 16 byte values."""
    if not isinstance(key, (bytes, bytearray)) or len(key) != 16:
        raise ValueError("AES-128 needs a 16-byte key.")
    words = [list(key[index:index + 4]) for index in range(0, 16, 4)]
    for index in range(4, 44):
        word = list(words[index - 1])
        if index % 4 == 0:
            word = word[1:] + word[:1]
            word = [SBOX[value] for value in word]
            word[0] ^= _ROUND_CONSTANTS[index // 4 - 1]
        words.append([a ^ b for a, b in zip(words[index - 4], word)])
    return [sum(words[round_ * 4:round_ * 4 + 4], []) for round_ in range(11)]


def encrypt_block(round_keys, block):
    """Encrypt one 16-byte block with expanded round keys."""
    state = [a ^ b for a, b in zip(block, round_keys[0])]
    for round_ in range(1, 11):
        state = [SBOX[value] for value in state]
        # ShiftRows: the state is stored column by column.
        state = [state[(index + 4 * (index % 4)) % 16] for index in range(16)]
        if round_ != 10:
            mixed = []
            for column in range(4):
                a0, a1, a2, a3 = state[4 * column:4 * column + 4]
                total = a0 ^ a1 ^ a2 ^ a3
                mixed += [
                    a0 ^ total ^ _DOUBLE[a0 ^ a1],
                    a1 ^ total ^ _DOUBLE[a1 ^ a2],
                    a2 ^ total ^ _DOUBLE[a2 ^ a3],
                    a3 ^ total ^ _DOUBLE[a3 ^ a0],
                ]
            state = mixed
        state = [a ^ b for a, b in zip(state, round_keys[round_])]
    return bytes(state)


def ctr_keystream(key, counter_block, length):
    """AES-128-CTR key stream with a 128-bit big-endian counter, as @noble/ciphers makes it."""
    round_keys = expand_key(key)
    counter = int.from_bytes(counter_block, "big")
    out = bytearray()
    while len(out) < length:
        out += encrypt_block(round_keys, counter.to_bytes(16, "big"))
        counter = (counter + 1) % (1 << 128)
    return bytes(out[:length])
