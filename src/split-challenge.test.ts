import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evaluateAll } from './dpf/eval';
import { generateDpf } from './dpf/gen';
import { deserializeKey, serializeKey } from './dpf/serialize';
import type { Bit } from './dpf/types';
import {
  createSplitChallenge,
  type SplitChallengeFixture,
  type SplitChallengePlatform,
  type SplitKeyView,
} from './split-challenge';

interface FixtureFile {
  domain_size: number;
  targets: [number, number];
  cases: Array<{
    bit: Bit;
    views: Array<{ party: Bit; serialized_hex: string; share: number[] }>;
  }>;
}

const vectors = JSON.parse(readFileSync('python/fixtures/vectors.json', 'utf8')) as FixtureFile;

interface KeyFixtureFile {
  domain_bits: number;
  cases: Array<{ bit: Bit; alpha: number; views: Array<{ party: Bit; serialized_hex: string; share: number[] }> }>;
}

const keyVectors = JSON.parse(readFileSync('python/fixtures/dpf-keys.json', 'utf8')) as KeyFixtureFile;

type KeyView = { party: number; serialized: Uint8Array; share: Uint8Array };
type Sample = { domain_size: number; targets: number[]; keys: KeyView[] };

/** The worked program's idea: the two shares differ only at the target. */
function solve(sample: Sample): Bit {
  const point = sample.keys[0]!.share.findIndex((value, index) => (value ^ sample.keys[1]!.share[index]!) === 1);
  return point === sample.targets[0] ? 0 : 1;
}

/** The control: the same program with the idea removed. It reads one share only. */
function control(sample: Sample): Bit {
  return sample.keys[1]!.share.indexOf(1) === sample.targets[0] ? 0 : 1;
}

function fromHex(value: string): Uint8Array {
  return Uint8Array.from(value.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
}

function fixture(bit: Bit): SplitChallengeFixture {
  const found = vectors.cases.find((entry) => entry.bit === bit);
  if (!found || found.views.length !== 2) throw new Error('missing fixture');
  const views = found.views.map((view) => ({
    party: view.party,
    serialized: fromHex(view.serialized_hex),
    share: Uint8Array.from(view.share),
  })) as [SplitKeyView, SplitKeyView];
  return { bit, views };
}

async function query(mode: 'one-key' | 'both-keys', bit: Bit): Promise<Record<string, unknown>> {
  const game = createSplitChallenge(mode, fixture(bit));
  return await game.oracles.key(undefined) as Record<string, unknown>;
}

describe('Split Point Challenge contract', () => {
  it('reproduces the frozen cross-runtime adapter fixture and the independent point-vector invariant', async () => {
    expect(vectors.domain_size).toBe(16);
    expect(vectors.targets).toEqual([3, 12]);
    for (const bit of [0, 1] as const) {
      const sample = await query('both-keys', bit);
      const keys = sample.keys as Array<{ party: number; serialized: Uint8Array; share: Uint8Array }>;
      expect(keys.map((key) => key.party)).toEqual([0, 1]);
      const joined = keys[0]!.share.map((value, index) => value ^ keys[1]!.share[index]!);
      expect(Array.from(joined).filter((value) => value === 1)).toHaveLength(1);
      expect(Array.from(joined).indexOf(1)).toBe(vectors.targets[bit]);
      expect(keys.map((key) => Array.from(key.serialized, (value) => value.toString(16).padStart(2, '0')).join(''))).toEqual(
        vectors.cases[bit]!.views.map((view) => view.serialized_hex),
      );
    }
  });

  it('uses the existing real generator with fresh target selection and returns copied key views', async () => {
    const calls: Array<{ alpha: number; domainBits: number }> = [];
    const platform: SplitChallengePlatform = {
      randomBytes: () => Uint8Array.of(1),
      generate: (alpha, domainBits) => {
        calls.push({ alpha, domainBits });
        return generateDpf(alpha, domainBits);
      },
    };
    const game = createSplitChallenge('both-keys', undefined, platform);
    const sample = await game.oracles.key(undefined) as { keys: Array<{ serialized: Uint8Array; share: Uint8Array }> };
    expect(calls).toEqual([{ alpha: 12, domainBits: 4 }]);
    expect(sample.keys).toHaveLength(2);
    const joined = sample.keys[0]!.share.map((value, index) => value ^ sample.keys[1]!.share[index]!);
    expect(Array.from(joined).indexOf(1)).toBe(12);
    sample.keys[0]!.share.fill(0);
    expect((await game.finish(1)).won).toBe(true);
  });

  it('exposes exactly one fixed-party view or both views according to the public exercise', async () => {
    const one = await query('one-key', 0);
    const both = await query('both-keys', 0);
    expect((one.keys as unknown[])).toHaveLength(1);
    expect((one.keys as Array<{ party: number }>)[0]!.party).toBe(0);
    expect((both.keys as unknown[])).toHaveLength(2);
    expect(one.targets).toEqual([3, 12]);
    expect(one.domain_size).toBe(16);
    expect(Object.keys(one).sort()).toEqual(['domain_size', 'keys', 'targets']);
    expect(Object.keys((one.keys as Array<Record<string, unknown>>)[0]!).sort()).toEqual(['party', 'serialized', 'share']);
  });

  it('scores exact integer guesses against the hidden target class', async () => {
    for (const bit of [0, 1] as const) {
      const won = createSplitChallenge('one-key', fixture(bit));
      await won.oracles.key(undefined);
      expect((await won.finish(bit)).won).toBe(true);
      const lost = createSplitChallenge('both-keys', fixture(bit));
      await lost.oracles.key(undefined);
      expect((await lost.finish((bit ^ 1) as Bit)).won).toBe(false);
    }
  });

  it('fails closed on arguments, repeat calls and sticky failures', async () => {
    const argument = createSplitChallenge('one-key', fixture(0));
    await expect(argument.oracles.key('leak')).rejects.toThrow('takes no argument');
    await expect(argument.oracles.key(undefined)).rejects.toThrow('takes no argument');

    const repeat = createSplitChallenge('both-keys', fixture(1));
    await repeat.oracles.key(undefined);
    await expect(repeat.oracles.key(undefined)).rejects.toThrow('may be called once');
    expect(() => repeat.finish(1)).toThrow('may be called once');
  });

  it('rejects wrong return types and calls after completion', async () => {
    const wrong = createSplitChallenge('one-key', fixture(0));
    await wrong.oracles.key(undefined);
    expect(() => wrong.parseResult(true)).toThrow('exactly integer 0 or 1');
    const two = createSplitChallenge('one-key', fixture(0));
    await two.oracles.key(undefined);
    expect(() => two.parseResult(2)).toThrow('exactly integer 0 or 1');

    const closed = createSplitChallenge('one-key', fixture(0));
    await closed.oracles.key(undefined);
    await closed.finish(0);
    await expect(closed.oracles.key(undefined)).rejects.toThrow('already closed');
  });

  it('rejects malformed key views before exposing them', () => {
    const bad = fixture(0);
    const malformed: SplitChallengeFixture = {
      bit: 0,
      views: [bad.views[0], { ...bad.views[1], share: Uint8Array.of(0, 1) }],
    };
    expect(() => createSplitChallenge('both-keys', malformed)).toThrow('invalid evaluated key share');
    const reversed: SplitChallengeFixture = {
      bit: 0,
      views: [{ ...bad.views[0], party: 1 }, { ...bad.views[1], party: 0 }],
    };
    expect(() => createSplitChallenge('both-keys', reversed)).toThrow('ordered by party');
  });

  it('keeps fixture objects independent and erases only retained private copies on disposal', async () => {
    const source = fixture(0);
    const before = source.views[0].share.slice();
    const game = createSplitChallenge('one-key', source);
    const exposed = await game.oracles.key(undefined) as { keys: Array<{ serialized: Uint8Array; share: Uint8Array }> };
    const publicSerialized = exposed.keys[0]!.serialized.slice();
    const publicShare = exposed.keys[0]!.share.slice();
    game.dispose?.();
    expect(source.views[0].share).toEqual(before);
    expect(exposed.keys[0]!.serialized).toEqual(publicSerialized);
    expect(exposed.keys[0]!.share).toEqual(publicShare);
    await expect(game.oracles.key(undefined)).rejects.toThrow('already closed');
  });

  it('matches the independent key fixture that the Python kit reproduces', () => {
    expect(keyVectors.domain_bits).toBe(4);
    expect(keyVectors.cases.map((entry) => entry.alpha)).toEqual([3, 12]);
    for (const entry of keyVectors.cases) {
      for (const view of entry.views) {
        const bytes = fromHex(view.serialized_hex);
        const key = deserializeKey(bytes);
        expect(key.party).toBe(view.party);
        expect(Array.from(evaluateAll(key))).toEqual(view.share);
        expect(serializeKey(key)).toEqual(bytes);
      }
    }
  });

  it('draws a fresh crypto-random target and fresh keys for every game on the default platform', async () => {
    const targets = new Set<number>();
    const roots = new Set<string>();
    for (let game = 0; game < 64; game += 1) {
      const sample = await createSplitChallenge('both-keys').oracles.key([]) as Sample;
      const joined = sample.keys[0]!.share.map((value, index) => value ^ sample.keys[1]!.share[index]!);
      targets.add(Array.from(joined).indexOf(1));
      for (const view of sample.keys) roots.add(Array.from(view.serialized.slice(1, 17)).join(','));
    }
    expect([...targets].sort((a, b) => a - b)).toEqual([3, 12]); // fails with chance 2^-63
    expect(roots.size).toBe(128);
  });

  it('lets the worked idea win every fresh game while the one-share control stays near chance', async () => {
    let solved = 0;
    let controlled = 0;
    const games = 200;
    for (let game = 0; game < games; game += 1) {
      const won = createSplitChallenge('both-keys');
      solved += Number((await won.finish(solve(await won.oracles.key([]) as Sample))).won);
      const blind = createSplitChallenge('both-keys');
      controlled += Number((await blind.finish(control(await blind.oracles.key([]) as Sample))).won);
    }
    expect(solved).toBe(games);
    // One share is 16 pseudorandom bits for both targets, so the control is right
    // about half the time; outside 60..140 of 200 has chance below 10^-8.
    expect(controlled).toBeGreaterThan(60);
    expect(controlled).toBeLessThan(140);
  });

  it('accepts no argument in the shapes the Python runner sends and refuses every other value', async () => {
    for (const raw of [[], null, undefined]) {
      const game = createSplitChallenge('both-keys', fixture(1));
      expect(((await game.oracles.key(raw)) as Sample).keys).toHaveLength(2);
    }
    for (const raw of [0, 1, '', [0], [[]], {}, Uint8Array.of()]) {
      const game = createSplitChallenge('one-key', fixture(0));
      await expect(game.oracles.key(raw as never)).rejects.toThrow('key takes no argument.');
    }
  });

  it('states every result text, the transcript and the post-game record', async () => {
    for (const bit of [0, 1] as const) {
      for (const mode of ['one-key', 'both-keys'] as const) {
        for (const guess of [0, 1] as const) {
          const game = createSplitChallenge(mode, fixture(bit));
          await game.oracles.key([]);
          const outcome = await game.finish(guess);
          expect(outcome.won).toBe(guess === bit);
          expect(outcome.title).toBe(guess === bit ? 'Correct target' : 'Incorrect target');
          expect(outcome.detail).toBe(`You returned ${guess} (target ${[3, 12][guess]}). The selected target was ${[3, 12][bit]}.`);
          expect(outcome.distinguishing).toEqual({ bit, guess });
          expect(outcome.queries).toEqual([{
            method: 'key',
            input: 'none',
            output: mode === 'one-key' ? '1 copied DPF key view over 16 public positions' : '2 copied DPF key views over 16 public positions',
          }]);
          expect(outcome.record).toEqual({ construction: 'Split Point BGI DPF', mode, domainSize: 16, targets: [3, 12] });
        }
      }
    }
    for (const raw of ['1', null, undefined, -1, 0.5, [1]]) {
      const game = createSplitChallenge('one-key', fixture(0));
      expect(() => game.parseResult(raw)).toThrow('Return exactly integer 0 or 1.');
    }
  });

  it('keeps the Python kit on the same starters, worked program and refusal words as the page', async () => {
    const page = await import('./student-challenge');
    const kit = (name: string) => readFileSync(`python/${name}`, 'utf8');
    expect(kit('starters/one_key.py')).toBe(page.ONE_KEY_STARTER);
    expect(kit('starters/both_keys.py')).toBe(page.BOTH_KEYS_STARTER);
    expect(kit('solutions/recover_target.py')).toBe(page.BOTH_KEYS_SOLUTION);
    expect(kit('solutions/one_key_baseline.py')).toBe(page.ONE_KEY_BASELINE);
    expect(page.BOTH_KEYS_STARTER).not.toContain('xor');
    const game = kit('labkit/game.py');
    for (const words of ['key takes no argument.', 'key may be called once.', 'This game is already closed.', 'Return exactly integer 0 or 1.', 'TARGETS = (3, 12)', 'DOMAIN_BITS = 4']) {
      expect(game).toContain(words);
    }
    expect(game).toContain('detail=f"You returned {answer} (target {TARGETS[answer]}). The selected target was {TARGETS[self._bit]}."');
  });
});
