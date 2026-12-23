import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { createSplitChallenge } from './split-challenge';
import { withReading } from './reading';

export const ONE_KEY_STARTER = `def adversary(oracle) -> int:
    sample = oracle.key()          # call key() once, with no argument
    view = sample["keys"][0]       # the only key view: what server 0 sees
    share = view["share"]          # 16 bytes, one 0 or 1 for each index 0 to 15
    # TODO: decide from this one view whether the target is 3 (return 0) or 12 (return 1).
    _ = share
    return 0
`;

export const ONE_KEY_BASELINE = `def adversary(oracle) -> int:
    oracle.key()
    # One key view looks like random bits for both targets, so this
    # program does not use it. A fixed guess is right in half of the
    # games, because each target is chosen with chance 1/2.
    return 0
`;

export const BOTH_KEYS_STARTER = `def adversary(oracle) -> int:
    sample = oracle.key()                # call key() once, with no argument
    left = sample["keys"][0]["share"]    # server 0's share: 16 bytes, each 0 or 1
    right = sample["keys"][1]["share"]   # server 1's share
    # TODO: use both shares to find the target index.
    # Return 0 for target 3 or 1 for target 12.
    _ = (left, right)
    return 0
`;

export const BOTH_KEYS_SOLUTION = `def adversary(oracle) -> int:
    sample = oracle.key()
    left = sample["keys"][0]["share"]    # server 0's share
    right = sample["keys"][1]["share"]   # server 1's share
    # The two shares are equal at every index except the target index.
    # So their XOR has exactly one 1, and it is at the target index.
    point = xor(left, right).index(1)
    return 0 if point == sample["targets"][0] else 1
`;

const jsOne = `async function attack(oracle) {
  await oracle.key();
  return 0;
}`;

const jsBoth = `async function attack(oracle) {
  const sample = await oracle.key();
  const point = xor(sample.keys[0].share, sample.keys[1].share).indexOf(1);
  return point === sample.targets[0] ? 0 : 1;
}`;

const KEY_RESULT = 'oracle.key() returns a dict: "domain_size" is 16, "targets" is [3, 12], and "keys" is a list of key views. A key view is a dict with "party" (0 or 1), "serialized" (the key itself, 86 bytes) and "share" (16 bytes: the 0 or 1 that this key gives at each index 0 to 15).';
const ANSWER_HINT = 'Call oracle.key() once, with no argument. Return 0 for target 3 or 1 for target 12.';

const exercises: StudentExercise<0 | 1>[] = [
  {
    id: 'one-key',
    label: 'One server: distinguish the target',
    description: 'You get what server 0 sees: its key and its share. Guess which target the key was made for.',
    inputHint: `${KEY_RESULT} Here "keys" has one key view, the one of server 0.`,
    apiHint: ANSWER_HINT,
    metric: {
      kind: 'distinguishing',
      explanation: 'Success rate is the part of the games in which you named the right target. Signed advantage is 2 × success rate − 1. With one key, every program should stay near success 0.5 and advantage 0, as long as AES cannot be told apart from a random function.',
    },
    card: withReading('challenge', {
      construction: 'One key of a fresh two-key DPF over 16 indices, made by this lab’s AES-based code (the same code as the Tree Microscope)',
      game: 'You see what server 0 sees: its key and its share. Guess the target: 3 or 12.',
      budget: 'One call to oracle.key(), with no argument.',
      predict: 'What success rate do you expect from a program that always returns 0? Can a program that looks at this one key do much better?',
    }),
    starter: jsOne,
    python: {
      starter: ONE_KEY_STARTER,
      apiHint: ANSWER_HINT,
    },
    worked: {
      source: jsOne,
      pythonSource: ONE_KEY_BASELINE,
      title: 'Guess without the key',
      prediction: 'Success rate near 0.5 and signed advantage near 0.',
      explanation: 'One share looks like 16 random bits for both targets, so the key gives no useful hint. A fixed guess is right in half of the games, because each target is chosen with chance 1/2. This rests on AES: the DPF hides the target from one server only as long as AES cannot be told apart from a random function. A batch of games can show no advantage, but it cannot prove that no program has one.',
    },
    createGame: () => createSplitChallenge('one-key'),
  },
  {
    id: 'both-keys',
    label: 'Colluding servers: recover the target',
    description: 'You get both keys and both shares, as if the two servers shared what they know (they collude). Find the target.',
    inputHint: `${KEY_RESULT} Here "keys" has two key views: server 0 first, then server 1.`,
    apiHint: ANSWER_HINT,
    metric: {
      kind: 'distinguishing',
      explanation: 'Success rate is the part of the games in which you named the right target. Signed advantage is 2 × success rate − 1.',
    },
    card: withReading('challenge', {
      construction: 'Both keys of one fresh two-key DPF over 16 indices, made by the same code',
      game: 'You see what both servers see. Find the target: 3 or 12.',
      budget: 'One call to oracle.key(), with no argument.',
      predict: 'What success rate can a program reach that uses both shares? Near 0.5, or more? Why?',
    }),
    starter: jsBoth,
    python: {
      starter: BOTH_KEYS_STARTER,
      apiHint: ANSWER_HINT,
    },
    worked: {
      source: jsBoth,
      pythonSource: BOTH_KEYS_SOLUTION,
      title: 'XOR the two shares',
      prediction: 'Success rate 1 and signed advantage 1: right in every game.',
      explanation: 'The two shares are equal at every index except the target, so their XOR is 1 at exactly one index: the target. This needs no attack on AES. The DPF only promises that one key alone hides the target. When one observer has both keys, as with “Give one server both keys” in Trust Boundary, nothing is hidden. That is why two-server PIR needs two servers that do not share their keys.',
    },
    createGame: () => createSplitChallenge('both-keys'),
  },
];

export function mountSplitChallenge(panel: HTMLElement): { dispose(): void } {
  const section = document.createElement('section');
  section.id = 'challenge';
  section.className = 'student-workspace';
  section.setAttribute('aria-label', 'Challenge');
  panel.append(section);
  const workspace = mountStudentWorkspace(section, {
    exercises,
    kind: 'Distinguish',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Measure what one DPF key hides, and what two keys together show.',
    intro: 'A distributed point function (DPF) hides one secret index, the target (α in the exhibits above), in two keys: one key for each server. Each server expands its key into a share: one bit for every index. One share alone should not show the target. In this Challenge you measure that, first with one key and then with both keys, as if the two servers worked together.',
    rules: 'Each game picks target 3 or target 12, each with chance 1/2, and makes two new keys with this lab’s AES-based DPF. Your program may call oracle.key() once, with no argument, and must return 0 (target 3) or 1 (target 12). A second call, an argument, another return value, an error or more than 4 seconds stops the run with an error. Such a game is never counted as a loss.',
    worlds: [
      { label: 'b = 0', title: 'Target 3', description: 'The two keys together give 1 at index 3 and 0 at every other index.' },
      { label: 'b = 1', title: 'Target 12', description: 'The two keys together give 1 at index 12 and 0 at every other index.' },
    ],
    runtimeHint: 'Your browser makes the two keys with this lab’s AES-based DPF and expands them into shares before your program starts. Your program gets copies. It runs in a separate Python worker, and each game has a time limit of 4 seconds.',
    traceHint: 'This shows the last game: the one oracle.key() call and how many key views it returned (not the key bytes). After the game it also shows which target was selected.',
    languages: ['python'],
    defaultTrials: 50,
    maxTrials: 500,
    pythonKit: { href: 'split-point-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'split-point-key-privacy-experiment.json',
  });

  // This lab's axe gate treats symbol-only text as an incomplete contrast
  // measurement. Preserve the shared icon+text+colour behavior with short
  // ASCII status icons whose contrast the gate can measure directly.
  const iconText: Readonly<Record<string, string>> = {
    '○': 'O',
    '■': '#',
    '↻': 'R',
    '…': '...',
    '✓': 'OK',
    '×': 'X',
  };
  const normalizeIcons = (): void => {
    for (const icon of section.querySelectorAll<HTMLElement>('.student-result-icon')) {
      const replacement = iconText[icon.textContent ?? ''];
      if (replacement) icon.textContent = replacement;
    }
  };
  normalizeIcons();
  const observer = new MutationObserver(normalizeIcons);
  observer.observe(section, { subtree: true, childList: true, characterData: true });
  return {
    dispose(): void {
      observer.disconnect();
      workspace.dispose();
    },
  };
}
