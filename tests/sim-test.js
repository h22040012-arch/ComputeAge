// node tests/sim-test.js  |  no packages or browser required
'use strict';
const assert = require('node:assert/strict');
require('../game/sim.js');
const {create, preview, start, pause, repair, tick, stats} = globalThis.Sim;
const clone = o => JSON.parse(JSON.stringify(o));
const sum = a => a.reduce((x, y) => x + y, 0);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' != ' + y);

function check(s) {
  const active = s.jobs.filter(j => j.status === 'running');
  assert.equal(s.pods.length, 8);
  assert.equal(s.done, s.jobs.filter(j => j.status === 'done').length);
  assert.equal(s.failed, s.jobs.filter(j => j.status === 'failed').length);
  assert.equal(stats(s).used, sum(active.map(j => j.gpus)));
  assert.ok(stats(s).used + stats(s).offline <= 10240);
  assert.equal(stats(s).earned, sum(s.jobs.filter(j => j.status === 'done').map(j => j.reward)));
  near(s.credits, s.initialCredits + s.earned - s.cost - s.penalties);
  near(s.cost, Math.round(s.energy * 1000 * s.tariff * 100) / 100);
  for (const p of s.pods) {
    assert.equal(p.used, sum(active.map(j => j.placement[p.id])));
    assert.ok(p.used >= 0 && p.used + p.offline <= 1280 && p.power >= 0);
    assert.equal(!!p.offline, !!p.fault);
  }
  for (const j of s.jobs) {
    assert.ok(j.saved >= 0 && j.saved <= j.progress && j.progress <= 1);
    assert.ok(j.placement.length === 8 && j.placement.every(n => n >= 0 && n % 8 === 0));
    assert.equal(sum(j.placement), j.gpus);
    if (j.status === 'running') {
      assert.ok(j.gpus > 0 && j.eta > 0 && j.eff > 0 && j.eff <= 1 && j.mem <= 80);
    } else {
      assert.equal(j.gpus, 0);
      assert.equal(j.power, 0);
    }
  }
}

// Invalid actions and planning are pure. Dense packing is faster on the first job.
{
  const s = create(), before = clone(s);
  check(s);
  assert.equal(stats(s).used, 4352);
  assert.equal(s.jobs.filter(j => j.status === 'running').length, 3);
  assert.equal(s.jobs.filter(j => j.status === 'queued').length, 3);
  const oom = preview(s, 'J104', 32, 'pack');
  assert.ok(!oom.ok && oom.mem > 80 && oom.reason.includes('显存'));
  for (const args of [['J104', 32], ['J104', 99], ['J104', 1280, 'bad'], ['J104', 1280, 'pack', 9],
    ['J104', 1280, 'pack', 0], ['J104', 1280, 'pack', -1, -1], ['J101', 2048], ['J107', 2048], ['none', 1]]) {
    assert.ok(start(s, ...args).length > 0);
  }
  assert.ok(pause(s, 'J104'));
  assert.ok(repair(s, 0));
  const tight = preview(s, 'J104', 1280, 'pack', 5);
  const apart = preview(s, 'J104', 1280, 'spread');
  assert.ok(tight.ok && apart.ok && tight.eff > apart.eff && tight.eta < apart.eta);
  assert.equal(tight.placement[5], 1280);
  assert.ok(preview(s, 'J104', 1280, 'pack', 5, 0).eff > tight.eff);
  assert.ok(preview(s, 'J104', 1280, 'pack', 5, 5).eff < tight.eff);
  assert.deepEqual(s, before);
  assert.equal(start(s, 'J104', 1280, 'pack', 5), '');
  assert.equal(s.jobs[3].eta, tight.eta);
  assert.equal(s.jobs[3].power, tight.power);
  const blocked = preview(s, 'J105', 5120);
  assert.ok(!blocked.ok && blocked.eta > 0 && blocked.mem > 0 && blocked.eff > 0);
  assert.equal(sum(blocked.placement), 10240 - stats(s).used);
  const initial = stats(s).power;
  tick(s);
  near(stats(s).energy, initial / 60);
  const progress = s.jobs[3].progress;
  assert.equal(pause(s, 'J104'), '');
  assert.equal(s.jobs[3].saved, progress);
  assert.equal(start(s, 'J104', 1024, 'pack', 7), '');
  assert.equal(s.jobs[3].progress, progress);
  check(s);
}

// Overlapping placements slow peers symmetrically. Pausing restores the original rate.
{
  const s = create(), prior = s.jobs[0].eff;
  assert.equal(start(s, 'J104', 512, 'pack', 1), '');
  assert.ok(s.jobs[0].eff < prior);
  assert.equal(pause(s, 'J104'), '');
  near(s.jobs[0].eff, prior);
}

// Running clock, saved state and multi-minute stepping agree across an incident.
{
  const s = create(), j = s.jobs[1], copy = clone(s);
  tick(s, 60);
  const saved = j.progress;
  assert.equal(saved, j.saved);
  assert.equal(s.jobs[6].status, 'queued');
  tick(s, 3);
  const restored = clone(s);
  assert.ok(j.progress > saved);
  tick(s);
  tick(restored);
  for (let i = 0; i < 64; ++i) tick(copy);
  assert.deepEqual(copy, s);
  assert.deepEqual(restored, s);
  assert.equal(s.pods[3].offline, 1280);
  assert.equal(j.status, 'paused');
  assert.equal(j.progress, saved);
  assert.ok(start(s, j.id, 1280, 'pack', 3));
  assert.equal(repair(s, 3), '');
  assert.ok(repair(s, 3));
  assert.equal(start(s, j.id, 1280, 'pack', 2), '');
  tick(s, 15);
  assert.equal(s.pods[3].repair, 1);
  assert.equal(s.pods[3].offline, 1280);
  tick(s);
  assert.equal(stats(s).offline, 0);
  assert.ok(j.progress > saved);
  check(s);
}
{
  const s = create(), j = s.jobs[1];
  pause(s, j.id);
  const original = j.progress;
  assert.equal(start(s, j.id, 1280, 'pack', 3, 0), '');
  tick(s, 64);
  assert.equal(j.progress, original);
  assert.equal(j.status, 'paused');
}

// Success on the deadline, failure one minute earlier and an idle run that cannot win.
for (const gap of [0, 1]) {
  const s = create(), job = s.jobs[3];
  assert.equal(start(s, job.id, job.recommended), '');
  job.deadline = job.eta - gap;
  tick(s, job.deadline);
  assert.equal(job.status, gap ? 'failed' : 'done');
  assert.equal(s.penalties, gap ? job.reward / 4 : 0);
  check(s);
}
for (const level of [1, 2, 3]) {
  const s = create(level);
  tick(s, 999);
  assert.ok(s.finished && !s.won && s.penalties > 0);
  check(s);
}

// Human-paced policy. Inspect the queue every five simulated minutes. Use the
// smallest viable allocation with at least nine minutes of slack, if available.
for (const level of [1, 2, 3]) {
  const s = create(level);
  const incidents = [];
  while (!s.finished) {
    if (s.minute % 5 === 0) {
      for (const p of s.pods) {
        if (p.fault && !p.repair) {
          incidents.push(p.id);
          assert.equal(repair(s, p.id), '');
        }
      }
      const up = s.jobs.filter(j => ['queued', 'paused'].includes(j.status)).sort((a,b) => a.deadline - b.deadline);
      for (const j of up) {
        const viable = j.options.map(g => ({g, ...preview(s, j.id, g)})).filter(v => v.ok && s.minute + v.eta <= j.deadline);
        const pick = viable.find(v => s.minute + v.eta + 9 <= j.deadline) || viable.at(-1);
        if (pick) {
          assert.equal(start(s, j.id, pick.g), '');
          assert.equal(j.eta, pick.eta);
          assert.equal(j.eff, pick.eff);
        }
      }
    }
    tick(s);
    check(s);
  }
  assert.ok(s.won && s.done >= s.target && s.credits >= 0);
  assert.equal(incidents.length, level);
  const final = clone(s);
  tick(s, 20);
  assert.ok(start(s, s.jobs[0].id, s.jobs[0].recommended));
  assert.ok(pause(s, s.jobs[0].id));
  assert.ok(repair(s, 1));
  assert.deepEqual(s, final);
  console.log('PASS', s.title, s.minute + 'min', s.done + '/' + s.target, s.energy.toFixed(2) + 'MWh', s.credits + 'CR');
}
