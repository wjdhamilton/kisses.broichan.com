import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { DEFAULT_STORY_PLAN, validateStoryPlan } from '../src/story-plan.js';
import { createStoryPlanFileSync } from '../src/story-plan-file-sync.js';

const copy = value => JSON.parse(JSON.stringify(value));
const plan = title => ({ ...copy(DEFAULT_STORY_PLAN), title });
const revision = digit => digit.repeat(64);
const snapshot = (value, rev = revision('a')) => ({ file: 'story/plan.json', revision: value ? rev : 'missing', plan: value });
const response = (value, status = 200) => ({ ok: status === 200, status, json: async () => copy(value) });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function fixture(remote, hasLocal = true) {
  const requests = [], states = [], loaded = [];
  let next = response(snapshot(remote)), puts = [];
  const sync = createStoryPlanFileSync({
    fetch: async (url, options = {}) => {
      assert.equal(url, '/__kisses_story_plan__');
      requests.push(copy(options));
      return options.method === 'PUT' ? (puts.shift() ?? response(snapshot(JSON.parse(options.body), revision('b')))) : next;
    }, onState: value => states.push(value.phase), onLoad: value => loaded.push(value),
  });
  return { sync, requests, states, loaded, setRead: value => { next = value; },
    queuePut: value => puts.push(value), open: value => sync.open(value, hasLocal),
    writes: () => requests.filter(request => request.method === 'PUT') };
}

// Opening a game never writes. Opening the editor seeds the missing project file.
const first = fixture(null);
assert.equal(first.requests.length, 0);
await first.open(plan('Existing browser writing'));
assert.equal(first.writes().length, 1);
assert.equal(first.writes()[0].headers['If-Match'], '"missing"');
assert.equal(JSON.parse(first.writes()[0].body).title, 'Existing browser writing');
assert.equal(first.states.at(-1), 'synced');

// A new browser adopts the file; existing different writing requires a choice.
const fresh = fixture(plan('Project writing'), false);
await fresh.open(plan('Default'));
assert.equal(fresh.loaded[0].title, 'Project writing');
assert.equal(fresh.writes().length, 0);
const conflict = fixture(plan('Project writing'));
await conflict.open(plan('Browser writing'));
assert.equal(conflict.states.at(-1), 'conflict');
await conflict.sync.save(plan('More browser writing'));
assert.equal(conflict.writes().length, 0);
await conflict.sync.keepBrowser(plan('More browser writing'));
assert.equal(conflict.writes()[0].headers['If-Match'], `"${revision('a')}"`);
const chooseProject = fixture(plan('Project writing'));
await chooseProject.open(plan('Browser writing'));
chooseProject.sync.loadProject();
assert.equal(chooseProject.loaded[0].title, 'Project writing');
assert.equal(chooseProject.writes().length, 0);

// Edits during initial load cannot be replaced by the project response.
const race = fixture(plan('Remote'), false), read = deferred();
race.setRead(read.promise);
const opening = race.open(plan('Default'));
race.sync.dirty();
read.resolve(response(snapshot(plan('Remote'))));
await opening;
assert.equal(race.loaded.length, 0);
assert.equal(race.states.at(-1), 'conflict');

// Slow writes are serialized and coalesce to the newest complete valid draft.
const serial = fixture(plan('Initial'));
await serial.open(plan('Initial'));
const slow = deferred(); serial.queuePut(slow.promise);
const saving = serial.sync.save(plan('First'));
serial.sync.dirty();
await serial.sync.save(plan('Second'));
await serial.sync.save(plan('Latest'));
assert.equal(serial.writes().length, 1);
slow.resolve(response(snapshot(plan('First'), revision('c'))));
await saving;
assert.equal(serial.writes().length, 2);
assert.equal(JSON.parse(serial.writes()[1].body).title, 'Latest');
assert.equal(serial.writes()[1].headers['If-Match'], `"${revision('c')}"`);
assert.equal(serial.states.at(-1), 'synced');

// Stale revisions stop, network failures remain retryable, invalid plans never send.
serial.queuePut(response(snapshot(plan('Other tab'), revision('d')), 409));
await serial.sync.save(plan('Local'));
assert.equal(serial.states.at(-1), 'conflict');
await serial.sync.save(plan('Still local'));
assert.equal(serial.writes().length, 3);
serial.sync.loadProject();
assert.equal(serial.loaded.at(-1).title, 'Other tab');
serial.queuePut(response(snapshot(null), 409));
await serial.sync.save(plan('File removed outside the editor'));
assert.equal(serial.states.at(-1), 'conflict');
serial.sync.loadProject();
assert.equal(serial.loaded.at(-1).title, 'Other tab', 'A removed file cannot replace browser writing with an empty plan.');
await serial.sync.keepBrowser(plan('Restore my browser writing'));
assert.equal(serial.writes().at(-1).headers['If-Match'], '"missing"');
serial.queuePut(Promise.resolve({ ok: false, status: 503 }));
await serial.sync.save(plan('Offline draft'));
assert.equal(serial.states.at(-1), 'unavailable');
await serial.sync.retry();
assert.equal(serial.states.at(-1), 'synced');
assert.throws(() => serial.sync.save({}), /Plan|plan/);
const unavailable = fixture(null);
unavailable.setRead(Promise.resolve({ ok: false, status: 404 }));
await unavailable.open(plan('Browser backup'));
assert.equal(unavailable.states.at(-1), 'unavailable');
assert.equal(unavailable.writes().length, 0);
unavailable.setRead(response(snapshot(null)));
await unavailable.sync.retry();
assert.equal(unavailable.states.at(-1), 'synced');

const backend = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'scripts/tests', '-p', 'test_story_plan_api.py'], { stdio: 'inherit' });
if (backend.error) throw backend.error;
assert.equal(backend.status, 0, 'Local server HTTP checks must pass.');
// Validate the complete current schema through both implementations, including
// all default panel fields and a legitimately empty chapter/plan.
for (const candidate of [DEFAULT_STORY_PLAN, { ...plan('Empty plan'), tasks: [] }]) {
  const result = spawnSync('python3', ['-c', 'import sys; sys.path.insert(0,"scripts"); from story_plan_api import parse_plan; parse_plan(sys.stdin.buffer.read())'],
    { input: JSON.stringify(validateStoryPlan(candidate)), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}
console.log('Story file PASS: real atomic HTTP saves, revisions/concurrent tabs, validation/origin/bounds, recovery, browser/file conflicts, protected initial load, serialized latest drafts and independent authoring.');
