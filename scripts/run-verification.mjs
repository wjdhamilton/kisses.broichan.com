import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { availableParallelism } from 'node:os';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const defaultScriptsDirectory = fileURLToPath(new URL('./', import.meta.url));
// Keep desktop capacity available while using otherwise idle cores. Explicit
// --jobs values still override this cap, including sequential verification.
export const DEFAULT_JOBS = Math.max(1, Math.min(6, availableParallelism() - 2));

const usage = `Usage: node scripts/run-verification.mjs [--jobs N] [CHECK ...]

Run every scripts/verify-*.mjs check in a separate Node process (${DEFAULT_JOBS} workers by default).
The default adapts to available CPUs, caps at 6, and leaves desktop headroom.
Select exact checks by short name or filename, for example:
  node scripts/run-verification.mjs --jobs 1
  node scripts/run-verification.mjs girls-encounter cats grandma-pa
  node scripts/run-verification.mjs scripts/verify-cats.mjs

Every selected check runs even if another fails. Exit status: 0 pass, 1 check failure,
2 invalid arguments or discovery failure. Per-check times include process startup.
`;

function validateJobs(jobs) {
  if (!Number.isSafeInteger(jobs) || jobs < 1) {
    throw new Error('--jobs must be a positive safe integer.');
  }
}

export function parseArguments(args) {
  const options = { jobs: DEFAULT_JOBS, selections: [], help: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') {
      options.help = true;
    } else if (argument === '--jobs' || argument.startsWith('--jobs=')) {
      const value = argument === '--jobs' ? args[++index] : argument.slice('--jobs='.length);
      if (!value || !/^\d+$/.test(value)) throw new Error('--jobs must be a positive safe integer.');
      options.jobs = Number(value);
      validateJobs(options.jobs);
    } else if (argument.startsWith('-')) {
      throw new Error(`Unknown option: ${argument}`);
    } else {
      if (!argument) throw new Error('A focused check name cannot be empty.');
      options.selections.push(argument);
    }
  }
  return options;
}

export async function discoverChecks(scriptsDirectory = defaultScriptsDirectory) {
  const entries = await readdir(scriptsDirectory, { withFileTypes: true });
  return entries.filter(entry => entry.isFile() && /^verify-.*\.mjs$/.test(entry.name))
    .map(entry => ({ name: entry.name, path: resolve(scriptsDirectory, entry.name) }))
    .sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0);
}

export function selectChecks(checks, selections = []) {
  if (!checks.length) throw new Error('No scripts/verify-*.mjs checks were found.');
  if (!selections.length) return checks;
  const selected = new Set();
  for (const selection of selections) {
    if (!selection) throw new Error('A focused check name cannot be empty.');
    const check = checks.find(({ name }) => selection === name
      || selection === `scripts/${name}` || selection === name.slice('verify-'.length, -'.mjs'.length));
    if (!check) throw new Error(`Unknown check: ${JSON.stringify(selection)}. Use its exact short name or verify-*.mjs filename.`);
    selected.add(check.name);
  }
  // Preserve discovery order, including for focused runs, and execute duplicates once.
  return checks.filter(check => selected.has(check.name));
}

function runCheck(check, cwd) {
  return new Promise(resolveResult => {
    const start = performance.now();
    const child = spawn(process.execPath, [check.path], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let spawnError;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', output => { stdout += output; });
    child.stderr.on('data', output => { stderr += output; });
    child.on('error', error => { spawnError = error.message; });
    child.on('close', (code, signal) => resolveResult({
      ...check, code, signal, spawnError, stdout, stderr,
      passed: code === 0 && !signal && !spawnError,
      milliseconds: performance.now() - start,
    }));
  });
}

export async function runChecks(checks, { jobs = DEFAULT_JOBS, cwd = dirname(defaultScriptsDirectory),
  onStart = () => {}, onResult = () => {} } = {}) {
  validateJobs(jobs);
  if (!checks.length) throw new Error('No verification checks were selected.');
  const start = performance.now();
  const results = new Array(checks.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < checks.length) {
      const index = nextIndex++;
      onStart(checks[index]);
      results[index] = await runCheck(checks[index], cwd);
      onResult(results[index]);
    }
  };
  // Even an extremely large valid --jobs value cannot allocate more workers
  // than discovered checks. Processes never share test globals or module caches.
  const workerCount = Math.min(jobs, checks.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return { results, workerCount, milliseconds: performance.now() - start };
}

const seconds = milliseconds => `${(milliseconds / 1000).toFixed(3)}s`;

function printResult(result, output) {
  output.write(`${result.passed ? 'PASS' : 'FAIL'} ${result.name} ${seconds(result.milliseconds)}\n`);
  if (result.passed) return;
  const reason = result.spawnError ? `could not start: ${result.spawnError}`
    : result.signal ? `signal ${result.signal}` : `exit ${result.code}`;
  output.write(`  ${reason}\n`);
  for (const [label, content] of [['stdout', result.stdout], ['stderr', result.stderr]]) {
    if (content) output.write(`--- ${result.name} ${label} ---\n${content}${content.endsWith('\n') ? '' : '\n'}`);
  }
  output.write(`--- end ${result.name} ---\n`);
}

export async function main(args = process.argv.slice(2), { scriptsDirectory = defaultScriptsDirectory,
  stdout = process.stdout, stderr = process.stderr } = {}) {
  try {
    const options = parseArguments(args);
    if (options.help) { stdout.write(usage); return 0; }
    const checks = selectChecks(await discoverChecks(scriptsDirectory), options.selections);
    const workers = Math.min(options.jobs, checks.length);
    stdout.write(`Running ${checks.length} verification check${checks.length === 1 ? '' : 's'} with ${workers} worker${workers === 1 ? '' : 's'}.\n`);
    const summary = await runChecks(checks, {
      jobs: options.jobs, cwd: dirname(resolve(scriptsDirectory)),
      onResult: result => printResult(result, stdout),
    });
    const passed = summary.results.filter(result => result.passed).length;
    const failed = summary.results.length - passed;
    const summedMilliseconds = summary.results.reduce((total, result) => total + result.milliseconds, 0);
    stdout.write(`${passed} passed, ${failed} failed; wall ${seconds(summary.milliseconds)}; sum of check times ${seconds(summedMilliseconds)}.\n`);
    return failed ? 1 : 0;
  } catch (error) {
    stderr.write(`Verification runner: ${error.message}\n`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main();
}
