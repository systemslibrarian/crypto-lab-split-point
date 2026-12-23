/** Tier A Split Point Challenge mutations; runs only in a temporary copy. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'split-point-challenge-mutations-'));
const challenge = 'src/split-challenge.ts';
const tests = ['src/split-challenge.test.ts'];
const originals = { [challenge]: readFileSync(join(root, challenge), 'utf8') };
const digest = (value) => createHash('sha256').update(value).digest('hex');
const lockedRunner = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  .packages['node_modules/crypto-lab-hidden-bit'];

const owners = {
  'inverted scorer': 'scores exact integer guesses against the hidden target class',
  'fixed hidden bit': 'uses the existing real generator with fresh target selection and returns copied key views',
  'reversed target mapping': 'uses the existing real generator with fresh target selection and returns copied key views',
  'one-key exposes party one': 'exposes exactly one fixed-party view or both views according to the public exercise',
  'one-key exposes both views': 'exposes exactly one fixed-party view or both views according to the public exercise',
  'both-key exposes one view': 'exposes exactly one fixed-party view or both views according to the public exercise',
  'hidden class metadata exposed': 'exposes exactly one fixed-party view or both views according to the public exercise',
  'returned views alias retained keys': 'keeps fixture objects independent and erases only retained private copies on disposal',
  'wrong party order accepted': 'rejects malformed key views before exposing them',
  'short share accepted': 'rejects malformed key views before exposing them',
  'valid point reconstruction rejected': 'reproduces the frozen cross-runtime adapter fixture and the independent point-vector invariant',
  'public argument accepted': 'fails closed on arguments, repeat calls and sticky failures',
  'second query permitted': 'fails closed on arguments, repeat calls and sticky failures',
  'forgotten sticky failure': 'fails closed on arguments, repeat calls and sticky failures',
  'game remains open after scoring': 'rejects wrong return types and calls after completion',
  'invalid answer accepted': 'rejects wrong return types and calls after completion',
  'web random source returns zeros': 'draws a fresh crypto-random target and fresh keys for every game on the default platform',
  'empty argument list refused': 'accepts no argument in the shapes the Python runner sends and refuses every other value',
  'result names the guessed target': 'states every result text, the transcript and the post-game record',
  'world counts record the guess as the bit': 'states every result text, the transcript and the post-game record',
  'transcript reports the wrong view count': 'states every result text, the transcript and the post-game record',
};

const mutations = [
  ['inverted scorer', [[challenge, 'const won = guess === bit;', 'const won = guess !== bit;']]],
  ['fixed hidden bit', [[challenge, 'return (sample[0]! & 1) as Bit;', 'return 0;']]],
  ['reversed target mapping', [[challenge, 'const keys = platform.generate(TARGETS[bit], DOMAIN_BITS);', 'const keys = platform.generate(TARGETS[(bit ^ 1) as Bit], DOMAIN_BITS);']]],
  ['one-key exposes party one', [[challenge, "mode === 'one-key' ? [views[0]] : views", "mode === 'one-key' ? [views[1]] : views"]]],
  ['one-key exposes both views', [[challenge, "mode === 'one-key' ? [views[0]] : views", "mode === 'one-key' ? [...views] : views"]]],
  ['both-key exposes one view', [[challenge, "mode === 'one-key' ? [views[0]] : views", "mode === 'both-keys' ? [views[0]] : views"]]],
  ['hidden class metadata exposed', [[challenge, '          keys: exposed.map(wireView),', '          keys: exposed.map(wireView),\n          hidden_class: bit,']]],
  ['returned views alias retained keys', [[
    challenge,
    '    serialized: view.serialized.slice(),\n    share: view.share.slice(),',
    '    serialized: view.serialized,\n    share: view.share,',
  ]]],
  ['wrong party order accepted', [[challenge, 'if (views[0].party !== 0 || views[1].party !== 1)', 'if (false && (views[0].party !== 0 || views[1].party !== 1))']]],
  ['short share accepted', [[challenge, 'view.share.length !== DOMAIN_SIZE', 'false']]],
  ['valid point reconstruction rejected', [[challenge, 'lit[0] !== TARGETS[bit]', 'lit[0] === TARGETS[bit]']]],
  ['public argument accepted', [[challenge, 'if (!noArgument(raw)) fail', 'if (false && !noArgument(raw)) fail']]],
  ['second query permitted', [[challenge, 'if (calls >= 1) fail', 'if (calls >= 2) fail']]],
  ['forgotten sticky failure', [[challenge, 'if (failure) throw failure;', 'if (false) throw failure;']]],
  ['game remains open after scoring', [[challenge, '      closed = true;\n      const won', '      closed = false;\n      const won']]],
  ['invalid answer accepted', [
    [challenge, 'if (raw !== 0 && raw !== 1) return fail', 'if (raw !== 0 && raw !== 1 && raw !== 2) return fail'],
    [challenge, '    return raw;\n  };', '    return raw as Bit;\n  };'],
  ]],
  ['web random source returns zeros', [[challenge, 'randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),', 'randomBytes: (length) => new Uint8Array(length),']]],
  ['empty argument list refused', [[challenge, '(Array.isArray(raw) && raw.length === 0)', '(Array.isArray(raw) && raw.length === -1)']]],
  ['result names the guessed target', [[challenge, 'The selected target was ${TARGETS[bit]}.', 'The selected target was ${TARGETS[guess]}.']]],
  ['world counts record the guess as the bit', [[challenge, 'distinguishing: { bit, guess },', 'distinguishing: { bit: guess, guess },']]],
  ['transcript reports the wrong view count', [[challenge, "${exposed.length === 1 ? 'view' : 'views'}", "${exposed.length === 2 ? 'view' : 'views'}"]]],
];

const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: 0,
  baselineBuildPassed: false,
  baselineBundle: null,
  sourceSha256: { [challenge]: digest(originals[challenge]) },
  testsSha256: { [tests[0]]: digest(readFileSync(join(root, tests[0]), 'utf8')) },
  runnerSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  sharedRunner: { resolved: lockedRunner?.resolved, integrity: lockedRunner?.integrity },
  mutations: [],
  restoredPassed: 0,
  restored: false,
  allKilled: false,
};

function requireBuild(label) {
  const result = spawnSync('npm', ['run', 'build'], { cwd: temporary, encoding: 'utf8', timeout: 300_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${label} did not typecheck and build: ${result.error ?? result.stdout + result.stderr}`);
}

function productionBundle() {
  const assets = join(temporary, 'dist', 'assets');
  const candidates = readdirSync(assets)
    .filter((name) => /^index-[A-Za-z0-9_-]+\.js$/.test(name))
    .map((name) => join(assets, name))
    .filter((file) => statSync(file).isFile());
  if (candidates.length !== 1) throw new Error(`Expected one index bundle; found ${candidates.length}.`);
  return { file: candidates[0].slice(temporary.length + 1), sha256: digest(readFileSync(candidates[0])) };
}

function runTests() {
  const reportPath = join(temporary, 'mutation-test-report.json');
  rmSync(reportPath, { force: true });
  const result = spawnSync(
    process.execPath,
    [join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...tests, '--reporter=json', `--outputFile=${reportPath}`, '--maxWorkers=2'],
    { cwd: temporary, encoding: 'utf8', timeout: 600_000, maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  const failedAssertions = report.testResults.flatMap((file) => file.assertionResults
    .filter((entry) => entry.status === 'failed')
    .map((entry) => ({ name: entry.fullName, messages: entry.failureMessages })));
  return { code: result.status, report, failedAssertions };
}

const restore = () => writeFileSync(join(temporary, challenge), originals[challenge]);
const skip = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report']);

try {
  cpSync(root, temporary, { recursive: true, filter: (source) => !skip.has(source.slice(root.length + 1).split(/[\\/]/)[0]) });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  requireBuild('Baseline');
  evidence.baselineBuildPassed = true;
  const baselineBundle = productionBundle();
  evidence.baselineBundle = baselineBundle;
  const baseline = runTests();
  if (baseline.code !== 0 || baseline.report.numPassedTests < 1) throw new Error('Baseline tests must pass first.');
  evidence.baselinePassed = baseline.report.numPassedTests;
  console.log(`Baseline: ${baseline.report.numPassedTests} tests passed.`);

  for (const [name, edits] of mutations) {
    restore();
    for (const [file, before, after] of edits) {
      const current = readFileSync(join(temporary, file), 'utf8');
      if (current.split(before).length !== 2) throw new Error(`Mutation anchor must occur exactly once: ${name}`);
      writeFileSync(join(temporary, file), current.replace(before, after));
    }
    requireBuild(`Mutation ${name}`);
    const mutatedBundle = productionBundle();
    if (mutatedBundle.sha256 === baselineBundle.sha256) throw new Error(`Mutation ${name} did not move the bundle.`);
    const result = runTests();
    if (result.code === 0) throw new Error(`SURVIVED: ${name}`);
    const owner = result.failedAssertions.find((entry) => entry.name.endsWith(owners[name]));
    if (!owner) throw new Error(`Mutation ${name} did not fail ${owners[name]}; failures: ${result.failedAssertions.map((entry) => entry.name).join(' | ')}`);
    evidence.mutations.push({
      name,
      owner: owner.name,
      failureMessages: owner.messages.map((message) => message.slice(0, 600)),
      buildPassed: true,
      baselineBundleSha256: baselineBundle.sha256,
      mutatedBundleSha256: mutatedBundle.sha256,
      mutatedSourceSha256: digest(readFileSync(join(temporary, challenge), 'utf8')),
      killed: true,
    });
    console.log(`KILLED: ${name} (${owner.name}).`);
  }

  restore();
  requireBuild('Restoration');
  const restoredBundle = productionBundle();
  const restored = runTests();
  evidence.restoredPassed = restored.report.numPassedTests;
  evidence.restoredBundle = restoredBundle;
  evidence.restoredBundleMatchesBaseline = restoredBundle.sha256 === baselineBundle.sha256;
  evidence.restored = restored.code === 0
    && evidence.restoredPassed === evidence.baselinePassed
    && evidence.restoredBundleMatchesBaseline
    && digest(readFileSync(join(temporary, challenge), 'utf8')) === digest(originals[challenge])
    && digest(readFileSync(join(root, challenge), 'utf8')) === digest(originals[challenge]);
  if (!evidence.restored) throw new Error('Restored source, bundle or tests did not return to baseline.');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} Split Point Challenge conditions were killed; restored source passes ${evidence.restoredPassed} tests.`);
} finally {
  mkdirSync(join(root, 'test-results'), { recursive: true });
  writeFileSync(join(root, 'test-results/student-challenge-mutations.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  rmSync(temporary, { recursive: true, force: true });
}
