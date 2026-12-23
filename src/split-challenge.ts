import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { evaluateAll } from './dpf/eval';
import { generateDpf } from './dpf/gen';
import { serializeKey } from './dpf/serialize';
import type { Bit, DpfKey } from './dpf/types';

export type SplitChallengeMode = 'one-key' | 'both-keys';

export interface SplitKeyView {
  readonly party: Bit;
  readonly serialized: Uint8Array;
  readonly share: Uint8Array;
}

export interface SplitChallengeFixture {
  readonly bit: Bit;
  readonly views: readonly [SplitKeyView, SplitKeyView];
}

export interface SplitChallengePlatform {
  randomBytes(length: number): Uint8Array;
  generate(alpha: number, domainBits: number): readonly [DpfKey, DpfKey];
}

const DOMAIN_BITS = 4;
const DOMAIN_SIZE = 2 ** DOMAIN_BITS;
const TARGETS = [3, 12] as const;

const webPlatform: SplitChallengePlatform = {
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
  generate: generateDpf,
};

function noArgument(raw: unknown): boolean {
  return raw === undefined || raw === null || (Array.isArray(raw) && raw.length === 0);
}

function freshBit(platform: SplitChallengePlatform): Bit {
  const sample = platform.randomBytes(1);
  if (!(sample instanceof Uint8Array) || sample.length !== 1) {
    throw new Error('Random source returned an invalid hidden-bit sample.');
  }
  return (sample[0]! & 1) as Bit;
}

function productionViews(bit: Bit, platform: SplitChallengePlatform): readonly [SplitKeyView, SplitKeyView] {
  const keys = platform.generate(TARGETS[bit], DOMAIN_BITS);
  return keys.map((key) => ({
    party: key.party,
    serialized: serializeKey(key),
    share: evaluateAll(key),
  })) as unknown as readonly [SplitKeyView, SplitKeyView];
}

function copyView(view: SplitKeyView): SplitKeyView {
  return { party: view.party, serialized: view.serialized.slice(), share: view.share.slice() };
}

function checkedViews(bit: Bit, input: readonly [SplitKeyView, SplitKeyView]): [SplitKeyView, SplitKeyView] {
  const views = input.map(copyView) as [SplitKeyView, SplitKeyView];
  if (views[0].party !== 0 || views[1].party !== 1) throw new Error('Challenge keys must be ordered by party.');
  for (const view of views) {
    if (!(view.serialized instanceof Uint8Array) || view.serialized.length === 0) {
      throw new Error('Challenge construction returned an invalid serialized key.');
    }
    if (!(view.share instanceof Uint8Array) || view.share.length !== DOMAIN_SIZE || view.share.some((value) => value !== 0 && value !== 1)) {
      throw new Error('Challenge construction returned an invalid evaluated key share.');
    }
  }
  const lit: number[] = [];
  for (let index = 0; index < DOMAIN_SIZE; index += 1) {
    if ((views[0].share[index]! ^ views[1].share[index]!) === 1) lit.push(index);
  }
  if (lit.length !== 1 || lit[0] !== TARGETS[bit]) {
    throw new Error('Challenge keys do not reconstruct the selected public target.');
  }
  return views;
}

function wireView(view: SplitKeyView): WireValue {
  return {
    party: view.party,
    serialized: view.serialized.slice(),
    share: view.share.slice(),
  };
}

export function createSplitChallenge(
  mode: SplitChallengeMode,
  fixture?: SplitChallengeFixture,
  platform: SplitChallengePlatform = webPlatform,
): StudentGame<Bit> {
  const bit = fixture?.bit ?? freshBit(platform);
  const views = checkedViews(bit, fixture?.views ?? productionViews(bit, platform));
  const transcript: StudentQuery[] = [];
  let calls = 0;
  let closed = false;
  let failure: Error | undefined;

  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error('This game is already closed.');
  };
  const takeCall = (raw: unknown): void => {
    checkOpen();
    if (!noArgument(raw)) fail(new TypeError('key takes no argument.'));
    if (calls >= 1) fail(new RangeError('key may be called once.'));
    calls += 1;
  };
  const parseResult = (raw: unknown): Bit => {
    checkOpen();
    if (raw !== 0 && raw !== 1) return fail(new TypeError('Return exactly integer 0 or 1.'));
    return raw;
  };

  return {
    oracles: Object.freeze({
      key: async (raw: unknown): Promise<WireValue> => {
        takeCall(raw);
        const exposed = mode === 'one-key' ? [views[0]] : views;
        transcript.push({
          method: 'key',
          input: 'none',
          output: `${exposed.length} copied DPF key ${exposed.length === 1 ? 'view' : 'views'} over ${DOMAIN_SIZE} public positions`,
        });
        return {
          domain_size: DOMAIN_SIZE,
          targets: [...TARGETS],
          keys: exposed.map(wireView),
        };
      },
    }),
    parseResult,
    finish: (answer: Bit) => {
      const guess = parseResult(answer);
      closed = true;
      const won = guess === bit;
      return {
        won,
        title: won ? 'Correct target' : 'Incorrect target',
        detail: `You returned ${guess} (target ${TARGETS[guess]}). The selected target was ${TARGETS[bit]}.`,
        queries: transcript.map((entry) => ({ ...entry })),
        distinguishing: { bit, guess },
        record: { construction: 'Split Point BGI DPF', mode, domainSize: DOMAIN_SIZE, targets: [...TARGETS] },
      };
    },
    dispose: () => {
      closed = true;
      for (const view of views) {
        view.serialized.fill(0);
        view.share.fill(0);
      }
    },
  };
}
