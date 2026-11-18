import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_JOBS, discoverChecks, parseArguments, runChecks, selectChecks } from '../run-verification.mjs';

const directory = await mkdtemp(join(tmpdir(), 'kisses-verification-runner-'));
const scriptsDirectory = join(directory, 'scripts');
const runnerUrl = new URL('../run-verification.mjs', import.meta.url).href;

function cli(args, target = scriptsDirectory) {
  return new Promise((resolve, reject) => {
    // Run the real CLI entry point against disposable fixtures, so a deliberate
    // failure never modifies a production check or invokes a nested full suite.
    const source = `import { main } from ${JSON.stringify(runnerUrl)};
      process.exitCode = await main(${JSON.stringify(args)}, { scriptsDirectory: ${JSON.stringify(target)} });`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', source], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', output => { stdout += output; });
    child.stderr.on('data', output => { stderr += output; });
    child.on('error', reject);
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

try {
  await mkdir(scriptsDirectory);
  await Promise.all([
    writeFile(join(scriptsDirectory, 'verify-a-fails.mjs'), `console.log('failure stdout'); console.error('failure stderr'); process.exitCode = 7;`),
    writeFile(join(scriptsDirectory, 'fixture-state.mjs'), `export const state = { count: 0 };`),
    ...['b', 'c'].map(name => writeFile(join(scriptsDirectory, `verify-${name}-isolated.mjs`),
      `import { state } from './fixture-state.mjs'; state.count += 1;
      globalThis.fixtureState = (globalThis.fixtureState ?? 0) + 1;
      console.log('isolated=' + globalThis.fixtureState + ';module=' + state.count);
      await new Promise(resolve => setTimeout(resolve, 80));`)),
    writeFile(join(scriptsDirectory, 'verify-d-after-failure.mjs'), `console.log('independent check completed');`),
    writeFile(join(scriptsDirectory, 'unrelated.mjs'), `throw new Error('must not run');`),
    writeFile(join(scriptsDirectory, 'verify-unrelated.txt'), `must not run`),
    mkdir(join(scriptsDirectory, 'verify-not-a-script.mjs')),
  ]);

  const checks = await discoverChecks(scriptsDirectory);
  assert.deepEqual(checks.map(check => check.name), [
    'verify-a-fails.mjs', 'verify-b-isolated.mjs', 'verify-c-isolated.mjs', 'verify-d-after-failure.mjs',
  ], 'Discovery includes every matching file, in stable order, and excludes other files/directories.');
  assert.deepEqual(selectChecks(checks).map(check => check.name), checks.map(check => check.name));
  assert.deepEqual(selectChecks(checks, ['d-after-failure', 'verify-b-isolated.mjs', 'scripts/verify-b-isolated.mjs'])
    .map(check => check.name), ['verify-b-isolated.mjs', 'verify-d-after-failure.mjs']);
  for (const selection of ['unknown', 'isolated', '', '../verify-b-isolated.mjs']) {
    assert.throws(() => selectChecks(checks, [selection]));
  }
  assert.throws(() => selectChecks([], []), /No scripts\/verify-/);
  for (const jobs of ['0', '-1', '1.5', 'Infinity', '9007199254740992', '', '2x']) {
    assert.throws(() => parseArguments(['--jobs', jobs]), /positive safe integer/);
  }
  assert.throws(() => parseArguments(['--jobs']), /positive safe integer/);
  assert.throws(() => parseArguments(['--unknown']), /Unknown option/);
  assert.throws(() => parseArguments(['']), /cannot be empty/);
  assert.ok(Number.isInteger(DEFAULT_JOBS) && DEFAULT_JOBS >= 1 && DEFAULT_JOBS <= 6);
  assert.equal(parseArguments([]).jobs, DEFAULT_JOBS);
  assert.equal(parseArguments(['--jobs=3']).jobs, 3, 'An explicit worker count overrides the adaptive default.');
  assert.equal(parseArguments(['--jobs=2']).jobs, 2);

  for (const jobs of [1, 2, Number.MAX_SAFE_INTEGER]) {
    let running = 0, maximum = 0;
    const started = [], completed = [];
    const summary = await runChecks(checks, {
      jobs, cwd: directory,
      onStart: check => { started.push(check.name); maximum = Math.max(maximum, ++running); },
      onResult: result => { completed.push(result.name); running -= 1; },
    });
    assert.equal(summary.workerCount, Math.min(jobs, checks.length));
    assert.equal(maximum, Math.min(jobs, checks.length), 'Concurrency stays bounded even with extreme valid worker counts.');
    assert.equal(running, 0);
    assert.deepEqual(started, checks.map(check => check.name));
    assert.equal(completed.length, checks.length, 'One failure cannot prevent subsequent independent checks.');
    assert.equal(summary.results[0].passed, false);
    assert.equal(summary.results[0].code, 7);
    assert.match(summary.results[0].stdout, /failure stdout/);
    assert.match(summary.results[0].stderr, /failure stderr/);
    assert.ok(summary.results.slice(1).every(result => result.passed));
    assert.equal(summary.results[1].stdout.trim(), 'isolated=1;module=1');
    assert.equal(summary.results[2].stdout.trim(), 'isolated=1;module=1', 'Separate processes isolate globals and ES module state.');
    assert.ok(summary.milliseconds > 0 && summary.results.every(result => result.milliseconds > 0));
  }

  const failure = await cli(['--jobs', '2']);
  assert.equal(failure.code, 1, 'A failed check gives the CLI a nonzero exit status.');
  assert.match(failure.stdout, /FAIL verify-a-fails\.mjs \d+\.\d{3}s\n  exit 7/);
  assert.match(failure.stdout, /--- verify-a-fails\.mjs stdout ---\nfailure stdout\n--- verify-a-fails\.mjs stderr ---\nfailure stderr\n--- end verify-a-fails\.mjs ---/);
  assert.match(failure.stdout, /PASS verify-d-after-failure\.mjs/);
  assert.match(failure.stdout, /3 passed, 1 failed; wall \d+\.\d{3}s; sum of check times \d+\.\d{3}s/);
  assert.equal(failure.stderr, '');

  const focused = await cli(['--jobs=1', 'c-isolated', 'scripts/verify-b-isolated.mjs', 'verify-b-isolated.mjs']);
  assert.equal(focused.code, 0);
  assert.match(focused.stdout, /Running 2 verification checks with 1 worker\./);
  assert.match(focused.stdout, /PASS verify-b-isolated\.mjs/);
  assert.match(focused.stdout, /PASS verify-c-isolated\.mjs/);
  assert.doesNotMatch(focused.stdout, /verify-a-fails|verify-d-after-failure/);
  assert.match(focused.stdout, /2 passed, 0 failed/);

  for (const args of [['unknown'], [''], ['--jobs', '0']]) {
    const rejected = await cli(args);
    assert.equal(rejected.code, 2);
    assert.equal(rejected.stdout, '', 'Invalid selection/configuration must not silently run another check.');
    assert.match(rejected.stderr, /^Verification runner:/);
  }
  const emptyDirectory = join(directory, 'empty');
  await mkdir(emptyDirectory);
  const empty = await cli([], emptyDirectory);
  assert.equal(empty.code, 2);
  assert.match(empty.stderr, /No scripts\/verify-/);
  const missing = await cli([], join(directory, 'missing'));
  assert.equal(missing.code, 2);
  assert.match(missing.stderr, /ENOENT/);

  const failedStarts = await runChecks(checks, { jobs: 2, cwd: join(directory, 'missing') });
  assert.equal(failedStarts.results.length, checks.length);
  assert.ok(failedStarts.results.every(result => !result.passed && /ENOENT/.test(result.spawnError)),
    'A process startup failure is recorded for every queued check instead of hanging the runner.');

  const signalDirectory = join(directory, 'signals');
  await mkdir(signalDirectory);
  await writeFile(join(signalDirectory, 'verify-signal.mjs'), `process.kill(process.pid, 'SIGTERM');`);
  const signalled = await cli([], signalDirectory);
  assert.equal(signalled.code, 1);
  assert.match(signalled.stdout, /FAIL verify-signal\.mjs[^\n]*\n  signal SIGTERM/);
  assert.match(signalled.stdout, /0 passed, 1 failed/);

  const help = await cli(['--help'], join(directory, 'missing'));
  assert.equal(help.code, 0);
  assert.match(help.stdout, /Usage: node scripts\/run-verification\.mjs/);
  assert.equal(help.stderr, '');
  console.log('Verification runner PASS: complete discovery, exact focused selection, bounded concurrency, process isolation, continued checks after failures, grouped diagnostics and CLI exit statuses.');
} finally {
  await rm(directory, { recursive: true, force: true });
}
