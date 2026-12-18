// 執行：node health-tracking/tests/engine.test.js
const assert = require('assert');
const E = require('../engine.js');

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; } catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}
const P = { sex: 'M', age: 70, heightCm: 165 };
const F = { sex: 'F', age: 50, heightCm: 155 };
const at = (min = 0) => new Date(Date.UTC(2026, 9, 1, 2, min)).toISOString();
const lv = (readings, person = P) => E.evaluateSession(person, readings.map((r, i) => Object.assign({ id: 'r' + i, at: at(i * 5) }, r)));
const item = (k, readings, person) => lv(readings, person).items[k];

// ── 血壓（院內修訂版：綠 <140/90；黃 140–159／90–99；橙 160–179／100–109；紅 ≥180／≥110）
t('BP green 129/79', () => assert.equal(item('bp', [{ sbp: 129, dbp: 79 }]).level, 'green'));
t('BP yellow by SBP 130 (cut-off 130/80 since 2026/12)', () => assert.equal(item('bp', [{ sbp: 130, dbp: 70 }]).level, 'yellow'));
t('BP yellow by DBP 80', () => assert.equal(item('bp', [{ sbp: 120, dbp: 80 }]).level, 'yellow'));
t('BP 139/89 is yellow under the 130/80 cut-off', () => assert.equal(item('bp', [{ sbp: 139, dbp: 89 }]).reason, '收縮壓 130–159 或舒張壓 80–99'));
t('BP yellow by SBP 140', () => assert.equal(item('bp', [{ sbp: 140, dbp: 75 }]).level, 'yellow'));
t('BP yellow by DBP 90', () => assert.equal(item('bp', [{ sbp: 120, dbp: 90 }]).level, 'yellow'));
t('BP yellow upper 159/99', () => assert.equal(item('bp', [{ sbp: 159, dbp: 99 }]).level, 'yellow'));
t('BP orange by SBP 160', () => assert.equal(item('bp', [{ sbp: 160, dbp: 80 }]).level, 'orange'));
t('BP orange by DBP 100', () => assert.equal(item('bp', [{ sbp: 130, dbp: 100 }]).level, 'orange'));
t('BP orange upper 179/109', () => assert.equal(item('bp', [{ sbp: 179, dbp: 109 }]).level, 'orange'));
t('BP red 180 provisional on single reading', () => { const r = item('bp', [{ sbp: 180, dbp: 95 }]); assert.equal(r.level, 'red'); assert.ok(r.provisional); });
t('BP red by DBP 110', () => assert.equal(item('bp', [{ sbp: 165, dbp: 110 }]).level, 'red'));
t('BP red confirmed after retest', () => { const r = item('bp', [{ sbp: 185, dbp: 95 }, { sbp: 181, dbp: 96 }]); assert.equal(r.level, 'red'); assert.ok(!r.provisional); });
t('BP retest drops to orange', () => assert.equal(item('bp', [{ sbp: 185, dbp: 95 }, { sbp: 165, dbp: 92 }]).level, 'orange'));
t('BP 165/95 + chest pain = orange, flagged emergency', () => { const r = item('bp', [{ sbp: 165, dbp: 95, symptoms: ['chest_pain'] }]); assert.equal(r.level, 'orange'); assert.ok(r.emergency); });
t('BP 185/95 + chest pain = red emergency, not provisional', () => { const r = item('bp', [{ sbp: 185, dbp: 95, symptoms: ['chest_pain'] }]); assert.equal(r.level, 'red'); assert.ok(r.emergency); assert.ok(!r.provisional); });

// ── 脈搏
t('pulse green', () => assert.equal(item('pulse', [{ pulse: 72 }]).level, 'green'));
t('pulse 55 asymptomatic yellow', () => assert.equal(item('pulse', [{ pulse: 55 }]).level, 'yellow'));
t('pulse 105 orange provisional', () => { const r = item('pulse', [{ pulse: 105 }]); assert.equal(r.level, 'orange'); assert.ok(r.provisional); });
t('pulse ARR orange', () => assert.equal(item('pulse', [{ pulse: 80, arr: true }]).level, 'orange'));
t('pulse 125 red', () => assert.equal(item('pulse', [{ pulse: 125 }]).level, 'red'));
t('pulse 105 + syncope red', () => assert.equal(item('pulse', [{ pulse: 105, symptoms: ['syncope'] }]).level, 'red'));

// ── 血氧
t('SpO2 96 green', () => assert.equal(item('spo2', [{ spo2: 96 }]).level, 'green'));
t('SpO2 93 single yellow', () => assert.equal(item('spo2', [{ spo2: 93 }]).level, 'yellow'));
t('SpO2 93 x3 orange', () => assert.equal(item('spo2', [{ spo2: 93 }, { spo2: 92 }, { spo2: 94 }]).level, 'orange'));
t('SpO2 93 then 96 green', () => assert.equal(item('spo2', [{ spo2: 93 }, { spo2: 96 }]).level, 'green'));
t('SpO2 90 red', () => assert.equal(item('spo2', [{ spo2: 90 }]).level, 'red'));
t('SpO2 below COPD baseline orange', () => assert.equal(item('spo2', [{ spo2: 92 }], Object.assign({ copd: true, spo2Baseline: 93 }, P)).level, 'orange'));

// ── 體溫
t('temp 36.5 green', () => assert.equal(item('temp', [{ temp: 36.5 }]).level, 'green'));
t('temp 37.5 yellow', () => assert.equal(item('temp', [{ temp: 37.5 }]).level, 'yellow'));
t('temp 38.2 orange, elderly same day', () => { const r = item('temp', [{ temp: 38.2 }]); assert.equal(r.level, 'orange'); assert.equal(r.timing.confirmDays, 0); });
t('temp 38.2 orange, young 48h', () => assert.equal(item('temp', [{ temp: 38.2 }], F).timing.confirmDays, 2));
t('temp 34.6 orange', () => assert.equal(item('temp', [{ temp: 34.6 }]).level, 'orange'));
t('temp 39 red', () => assert.equal(item('temp', [{ temp: 39.0 }]).level, 'red'));
t('temp 37.6 + seizure red', () => assert.equal(item('temp', [{ temp: 37.6, symptoms: ['seizure'] }]).level, 'red'));

// ── 血糖
t('FPG 99 green', () => assert.equal(item('glucose', [{ glucose: 99, glucoseType: '空腹' }]).level, 'green'));
t('FPG 110 yellow', () => assert.equal(item('glucose', [{ glucose: 110, glucoseType: '空腹' }]).level, 'yellow'));
t('FPG 126 orange', () => assert.equal(item('glucose', [{ glucose: 126, glucoseType: '空腹' }]).level, 'orange'));
t('PC 180 yellow', () => assert.equal(item('glucose', [{ glucose: 180, glucoseType: '飯後' }]).level, 'yellow'));
t('PC 200 orange', () => assert.equal(item('glucose', [{ glucose: 200, glucoseType: '飯後' }]).level, 'orange'));
t('any 300 red', () => assert.equal(item('glucose', [{ glucose: 300, glucoseType: '空腹' }]).level, 'red'));
t('on-med hypo with symptoms red', () => assert.equal(item('glucose', [{ glucose: 62, symptoms: ['hypo_sx'] }], Object.assign({ medDM: true }, P)).level, 'red'));
t('hypo w/o symptoms orange (assumption)', () => assert.equal(item('glucose', [{ glucose: 65 }]).level, 'orange'));

// ── 血脂
t('lipid green', () => assert.equal(item('lipid', [{ ldl: 120, tg: 140 }]).level, 'green'));
t('lipid TG 160 yellow', () => assert.equal(item('lipid', [{ ldl: 120, tg: 160 }]).level, 'yellow'));
t('lipid LDL 170 orange', () => assert.equal(item('lipid', [{ ldl: 170 }]).level, 'orange'));
t('lipid LDL 190 red, 7 days', () => { const r = item('lipid', [{ ldl: 190 }]); assert.equal(r.level, 'red'); assert.equal(r.timing.confirmDays, 7); });
t('lipid TC only = na', () => assert.equal(item('lipid', [{ tc: 230 }]).level, 'na'));

// ── 代謝症候群
t('MetS 3 items orange', () => assert.equal(item('mets', [{ waist: 92, sbp: 132, dbp: 80, tg: 160, hdl: 45, glucose: 95, glucoseType: '空腹' }]).level, 'orange'));
t('MetS 0 with all data green', () => assert.equal(item('mets', [{ waist: 85, sbp: 120, dbp: 70, tg: 100, hdl: 55, glucose: 90, glucoseType: '空腹' }]).level, 'green'));
t('MetS 0 incomplete = na', () => assert.equal(item('mets', [{ waist: 85, sbp: 120, dbp: 70 }]).level, 'na'));
t('MetS uses 130/85 not 130/80', () => assert.equal(item('mets', [{ waist: 92, sbp: 125, dbp: 82, tg: 160, hdl: 55, glucose: 90, glucoseType: '空腹' }]).value.startsWith('2'), true));

// ── 體位
t('BMI 22 green', () => assert.equal(item('body', [{ weight: 60 }]).level, 'green'));
t('BMI 25 yellow', () => assert.equal(item('body', [{ weight: 68 }]).level, 'yellow'));
t('BMI 28 orange', () => assert.equal(item('body', [{ weight: 76 }]).level, 'orange'));
t('female body fat 36 orange', () => assert.equal(item('body', [{ weight: 52, bodyFat: 36 }], F).level, 'orange'));
t('male body fat 9 orange', () => assert.equal(item('body', [{ weight: 60, bodyFat: 9 }]).level, 'orange'));

// ── 生活型態項目不計入整體層級
t('body excluded from overall', () => {
  const ev = lv([{ sbp: 120, dbp: 70, weight: 80 }]);
  assert.equal(ev.items.body.level, 'orange'); assert.equal(ev.overall, 'green'); assert.equal(ev.lifestyle, 'orange');
});
t('lifestyle-only abnormal opens no episode', () => {
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', heightCm: 165 }], measurements: [{ id: 'a', personId: 'p1', at: '2026-01-01T01:00:00Z', sbp: 120, dbp: 70, weight: 80 }], episodes: [] };
  const r = E.ingest(db, 'p1', '2026-01-01T01:00:00Z');
  assert.equal(r.episode, undefined); assert.equal(db.episodes.length, 0);
  assert.ok(E.lifestylePrescription(db.persons[0], r.ev).includes('BMI'));
});
t('lifestyle items ride along in the prescription of a BP episode', () => {
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', heightCm: 165 }], measurements: [{ id: 'a0', personId: 'p1', at: '2025-12-30T01:00:00Z', sbp: 165, dbp: 80 }], episodes: [] };
  E.ingest(db, 'p1', '2025-12-30T01:00:00Z');
  db.measurements.push({ id: 'a', personId: 'p1', at: '2026-01-01T01:00:00Z', sbp: 165, dbp: 80, weight: 80 });
  const { episode: ep } = E.ingest(db, 'p1', '2026-01-01T01:00:00Z');
  assert.equal(ep.level, 'orange'); assert.ok(E.prescription(db.persons[0], ep).includes('生活型態追蹤'));
  assert.equal(new Date(ep.due.confirm) - new Date('2026-01-01T01:00:00Z') > 20 * 864e5, true, 'lifestyle timing does not shorten BP deadlines');
});

t('MetS still counts toward overall and opens an episode with referral', () => {
  const ev = lv([{ waist: 92, sbp: 120, dbp: 80, tg: 160, hdl: 38, glucose: 95, glucoseType: '空腹' }]);
  assert.equal(ev.items.mets.level, 'orange'); assert.ok(!ev.items.mets.lifestyle); assert.equal(ev.overall, 'orange');
  assert.ok(ev.items.mets.actions.some((a) => a.includes('轉介')));
});

// ── 整體層級取最高
t('overall = max', () => assert.equal(lv([{ sbp: 145, dbp: 70, glucose: 130, glucoseType: '空腹', spo2: 97 }]).overall, 'orange'));

// ── 閉環流程
function db0() { return { persons: [{ id: 'p1', name: '測試', sex: 'M', birth: '1950-01-01', heightCm: 165 }], measurements: [], episodes: [] }; }
const add = (db, at, v) => { db.measurements.push(Object.assign({ id: 'm' + db.measurements.length, personId: 'p1', at }, v)); return E.ingest(db, 'p1', at); };
const D = (d, h = 9) => new Date(2026, 0, d, h).toISOString();

// 血壓 7 天內 2 次：同日相隔 2 小時（不同場次）各量 1 次
const add2 = (db, at, v) => { add(db, new Date(new Date(at).getTime() - 2 * 3600000).toISOString(), v); return add(db, at, v); };
const loop = (db, ep, at, visit) => { E.act(db, ep.id, 'notify', {}, at); E.act(db, ep.id, 'intervene', { rx: 'x' }, at); E.act(db, ep.id, 'confirm', visit ? { visitDate: visit } : {}, at); };
const DT = (y, m, d) => new Date(y, m - 1, d, 9).toISOString();

t('one round: detect -> notify -> intervene -> confirm', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  assert.equal(ep.level, 'orange'); assert.equal(ep.state, 'detected');
  assert.throws(() => E.act(db, ep.id, 'intervene', { rx: 'x' }, D(2)), /通知/);
  E.act(db, ep.id, 'notify', { method: '電話', assignee: '社區護理師 甲' }, D(2), '社區護理師 甲');
  assert.throws(() => E.act(db, ep.id, 'intervene', {}, D(2)), /健康處方/);
  E.act(db, ep.id, 'intervene', { rx: E.prescription(db.persons[0], ep) }, D(3));
  assert.throws(() => E.act(db, ep.id, 'confirm', {}, D(10)), /就醫日期/);
  E.act(db, ep.id, 'confirm', { visitDate: '2026-01-15', facility: '彰基' }, D(16));
  assert.equal(ep.state, 'confirmed');
  assert.equal(ep.nextDue.slice(0, 10), new Date(2026, 3, 1, 23, 59).toISOString().slice(0, 10), 'orange re-check 90 days from detection');
  assert.throws(() => E.act(db, ep.id, 'notify', {}, D(17)), /本輪已完成/);
});

t('readings before the re-check date do not open a new round', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  loop(db, ep, D(2), '2026-01-03');
  add(db, D(10), { sbp: 166, dbp: 85 });
  add(db, D(20), { sbp: 150, dbp: 85 });
  assert.equal(db.episodes.length, 1);
});

t('higher reading after confirmation opens a new round immediately', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 70 });
  loop(db, ep, D(2));
  const { episode: n } = add(db, D(10), { sbp: 182, dbp: 100 });
  assert.equal(db.episodes.length, 2); assert.equal(n.level, 'red'); assert.equal(n.state, 'detected'); assert.equal(n.cycle, 2);
  assert.equal(ep.recheck.kind, 'upgrade');
});

t('after re-check date: still abnormal opens next round; downgrade needs 2 consecutive lower', () => {
  const db = db0();
  const { episode: ep } = add2(db, DT(2026, 1, 1), { sbp: 165, dbp: 85 });
  loop(db, ep, DT(2026, 1, 2), '2026-01-03');
  add(db, DT(2026, 3, 20), { sbp: 120, dbp: 70 });        // 複測日前：綠
  add(db, DT(2026, 4, 5), { sbp: 145, dbp: 80 });        // 複測日後：黃，單次暫定，先不判定
  assert.equal(db.episodes.length, 1);
  const { episode: n } = add(db, DT(2026, 4, 6), { sbp: 145, dbp: 80 }); // 7 天 2 次平均黃；前一次已併入平均 → 黃
  assert.equal(db.episodes.length, 2); assert.equal(n.level, 'yellow'); assert.equal(ep.recheck.level, 'yellow');
  assert.ok(n.log[0].text.includes('降為黃層'));
});

t('after re-check date: one lower reading keeps the level (no single-reading downgrade)', () => {
  const db = db0();
  const { episode: ep } = add2(db, DT(2026, 1, 1), { sbp: 165, dbp: 85 });
  loop(db, ep, DT(2026, 1, 2), '2026-01-03');
  add(db, DT(2026, 3, 20), { sbp: 168, dbp: 85 });        // 複測日前：仍橙
  add(db, DT(2026, 4, 5), { sbp: 150, dbp: 80 });        // 複測日後：黃，單次暫定
  E.expirePending(db, DT(2026, 4, 13));                  // 7 天未再量 → 以單次判定；最近 2 次 = 橙、黃 → 橙
  const n = db.episodes[db.episodes.length - 1];
  assert.equal(db.episodes.length, 2); assert.equal(n.level, 'orange');
});

t('after re-check date: two green readings return to routine without a new round', () => {
  const db = db0();
  const { episode: ep } = add2(db, DT(2026, 1, 1), { sbp: 145, dbp: 80 });
  loop(db, ep, DT(2026, 1, 2));
  add(db, DT(2026, 6, 25), { sbp: 120, dbp: 70 });
  add(db, DT(2026, 7, 5), { sbp: 122, dbp: 72 });
  assert.equal(db.episodes.length, 1); assert.equal(ep.recheck.level, 'green'); assert.equal(ep.nextDue, null);
});

t('upgrade during an open round goes back to detect', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 70 });
  E.act(db, ep.id, 'notify', {}, D(2));
  add(db, D(5), { sbp: 182, dbp: 100 });
  assert.equal(ep.level, 'red'); assert.equal(ep.state, 'detected'); assert.equal(ep.notify, undefined);
});

t('same-session retest normal auto-closes', () => {
  const db = db0();
  const { episode: ep } = add(db, D(1, 9), { temp: 37.4 });
  assert.equal(ep.level, 'yellow');
  add(db, new Date(new Date(D(1, 9)).getTime() + 30 * 60000).toISOString(), { temp: 36.8 });
  assert.equal(ep.state, 'closed'); assert.equal(ep.close.reason, '同場次重測正常');
});

t('red: re-check 2 weeks after visit, physician close needs follow-up date', () => {
  const db = db0();
  const { episode: ep } = add(db, D(1), { glucose: 320, glucoseType: '隨機' });
  assert.equal(ep.level, 'red');
  assert.ok(new Date(ep.due.confirm) - new Date(D(1)) < 2 * 86400000);
  loop(db, ep, D(1, 11), '2026-01-01');
  assert.equal(ep.nextDue.slice(0, 10), '2026-01-15');
  assert.equal(E.nextStep(ep, D(2)).label, '就醫後 2 週電訪並請回站複測');
  const q = E.quality(db, D(20), null);
  assert.equal(q.redSameDay.k, 1); assert.equal(q.redSameDay.n, 1);
  const db2 = db0(); const { episode: e2 } = add(db2, D(1), { sbp: 185, dbp: 100 });
  assert.throws(() => E.act(db2, e2.id, 'close', { reason: '已轉由醫師持續管理' }, D(2)), /回診日期/);
  E.act(db2, e2.id, 'close', { reason: '已轉由醫師持續管理', followupDate: '2026-02-01' }, D(2));
  assert.equal(e2.state, 'closed');
});

t('overdue step and re-check reminders count as unclosed', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2));
  assert.ok(E.nextStep(ep, D(30)).overdue);
  assert.equal(E.quality(db, D(30), null).unclosed, 1);
  const db2 = db0(); const { episode: e2 } = add2(db2, DT(2026, 1, 1), { sbp: 145, dbp: 80 }); loop(db2, e2, DT(2026, 1, 2));
  assert.equal(E.recheckOverdue(db2, DT(2026, 8, 1)).length, 1);
  const q = E.quality(db2, DT(2026, 8, 1), null);
  assert.equal(q.unclosed, 1); assert.equal(q.retest.n, 1); assert.equal(q.retest.k, 0);
});

// ── 健康 888（只看三高）
t('888 find: registered vs measured a 3-high item at least once', () => {
  const db = db0(); db.persons.push({ id: 'p2', name: 'B', sex: 'F', birth: '1950-01-01' });
  add(db, D(1), { sbp: 120, dbp: 70 });
  db.measurements.push({ id: 'x', personId: 'p2', at: D(1), spo2: 97, temp: 36.5 }); // 非三高項目
  const c = E.cascade888(db, D(2));
  assert.equal(c.find.k, 1); assert.equal(c.find.n, 2); assert.deepEqual(c.ids.unscreened, ['p2']);
});
t('888 intervene: only 3-high abnormalities count', () => {
  const db = db0();
  add(db, D(1), { sbp: 120, dbp: 70, temp: 37.5, weight: 70 }); // 體溫黃、BMI 黃，但三高綠
  assert.equal(E.cascade888(db, D(2)).intervene.n, 0);
  const { episode: ep } = add2(db, D(15), { sbp: 165, dbp: 85 });
  let c = E.cascade888(db, D(16));
  assert.equal(c.intervene.n, 1); assert.equal(c.intervene.k, 0);
  E.act(db, ep.id, 'notify', {}, D(17));
  assert.equal(E.cascade888(db, D(18), { entry: 'notified' }).intervene.k, 1);
  assert.equal(E.cascade888(db, D(18), { entry: 'intervened' }).intervene.k, 0);
  assert.equal(E.cascade888(db, D(18)).intervene.k, 0, 'default: needs intervention + structured counseling');
});
t('888 improve: two consecutive sessions below peak, ignoring non-3-high items', () => {
  const db = db0();
  add(db, D(1), { sbp: 165, dbp: 85 });                 // 橙（7 天未再量 → 以單次判定）
  add(db, D(10), { sbp: 145, dbp: 75, weight: 76 });    // 三高黃（BMI 橙不影響）
  assert.equal(E.cascade888(db, D(11)).improve.k, 0, 'single reading still pending');
  let c = E.cascade888(db, D(18));
  assert.equal(c.improve.n, 1); assert.equal(c.improve.k, 0, 'one lower session is not enough');
  assert.equal(E.cascade888(db, D(18), { downgrade: 1 }).improve.k, 1, 'single-session option');
  add(db, D(20), { sbp: 128, dbp: 76 });                // 綠
  assert.equal(E.cascade888(db, D(21)).improve.k, 1);
});
t('888 improve: rise resets the run and raises the peak', () => {
  const db = db0();
  add(db, D(1), { sbp: 165, dbp: 85 });   // 橙
  add(db, D(5), { sbp: 145, dbp: 75 });   // 黃
  add(db, D(10), { sbp: 182, dbp: 112 }); // 紅：新高峰
  add(db, D(15), { sbp: 165, dbp: 85 });  // 橙（低於紅）
  assert.equal(E.cascade888(db, D(16)).improve.k, 0);
  add(db, D(20), { sbp: 162, dbp: 85 });  // 橙（連續第 2 次低於紅）
  assert.equal(E.cascade888(db, D(21)).improve.k, 1);
});
t('888: same-session retest back to green is not counted as yellow', () => {
  const db = db0();
  add(db, D(1, 9), { glucose: 110, glucoseType: '空腹' });
  add(db, new Date(new Date(D(1, 9)).getTime() + 30 * 60000).toISOString(), { glucose: 95, glucoseType: '空腹' });
  assert.equal(E.cascade888(db, D(2)).intervene.n, 0);
});

// ── 健康處方（院內文件）
t('rx uses hospital library by measured value', () => {
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'F', birth: '1950-01-01', heightCm: 155 }], measurements: [{ id: 'a', personId: 'p1', at: '2026-01-01T01:00:00Z', sbp: 145, dbp: 82, ldl: 165, tg: 120, hdl: 55 }], episodes: [] };
  const { episode: ep } = E.ingest(db, 'p1', '2026-01-01T01:00:00Z');
  const rx = E.prescription(db.persons[0], ep);
  assert.ok(rx.includes('【高血壓警示】')); assert.ok(rx.includes('【LDL高風險】')); assert.ok(!rx.includes('【三酸甘油脂正常】'));
  assert.ok(rx.includes('目前不需轉介就醫') === false && rx.includes('請於 4 週內就醫'));
  assert.equal((rx.match(/⚠ /g) || []).length, 3, 'disclaimers once');
});
t('rx falls back and says so when the document has no category', () => {
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', heightCm: 165 }], measurements: [{ id: 'a', personId: 'p1', at: '2026-01-01T01:00:00Z', temp: 37.5 }], episodes: [] };
  const { episode: ep } = E.ingest(db, 'p1', '2026-01-01T01:00:00Z');
  assert.ok(E.prescription(db.persons[0], ep).includes('院內衛教文件未涵蓋'));
});

t('BP prescription follows the hospital tiers (green <130/80; yellow without referral)', () => {
  const mk = (sbp, dbp) => { const db = { persons: [{ id: 'p1', name: 'x', sex: 'F', birth: '1950-01-01' }], measurements: [{ id: 'a', personId: 'p1', at: '2026-01-01T01:00:00Z', sbp, dbp, glucose: 110, glucoseType: '空腹' }], episodes: [] }; const { episode: ep } = E.ingest(db, 'p1', '2026-01-01T01:00:00Z'); return E.prescription(db.persons[0], ep); };
  assert.ok(!mk(125, 75).includes('高血壓警示'), '125/75 is green: no BP section');
  const y = mk(145, 85); assert.ok(y.includes('【高血壓警示】') && !y.includes('心臟內科接受進一步評估'), 'yellow: no referral line');
  const o = mk(165, 85); assert.ok(o.includes('心臟內科接受進一步評估'), 'orange: referral line');
});

t('regradeOpen applies new rules to open episodes and logs it', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 80 });
  ep.level = 'red'; ep.initialLevel = 'red'; // 模擬舊規則留下的層級
  const db2 = db0(); const { episode: e2 } = add2(db2, D(1), { sbp: 143, dbp: 70 }); e2.level = 'orange';
  const db3 = db0(); const { episode: e3 } = add2(db3, D(1), { sbp: 125, dbp: 70, glucose: 110, glucoseType: '空腹' }); e3.items = [{ key: 'bp', level: 'orange' }]; e3.level = 'orange';
  let ch = E.regradeOpen(db, D(2));
  assert.equal(ep.level, 'orange'); assert.ok(ep.log.some((l) => l.text.includes('規則更新'))); assert.equal(ch.length, 1);
  E.regradeOpen(db2, D(2)); assert.equal(e2.level, 'yellow', '143/70 is yellow under revised tiers');
  E.regradeOpen(db3, D(2)); assert.equal(e3.level, 'yellow'); assert.deepEqual(e3.items.map((i) => i.key), ['glucose', 'mets'], 'BP no longer abnormal; fasting 110 counts for glucose and one MetS criterion');
  const db4 = db0(); const { episode: e4 } = add(db4, D(1), { sbp: 125, dbp: 70 }); assert.equal(e4, undefined);
  const db5 = db0(); const { episode: e5 } = add2(db5, D(1), { sbp: 145, dbp: 70 }); db5.measurements.forEach((m) => { m.sbp = 120; }); // 數值改變後已不異常
  E.regradeOpen(db5, D(2)); assert.equal(e5.state, 'closed'); assert.equal(e5.close.reason, E.REGRADE_CLOSE);
  assert.equal(db.rulesVersion, E.RULES_VERSION);
});
t('regradeOpen keeps the highest level since the case opened (no silent downgrade)', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 80 }); // 橙
  add(db, D(5), { sbp: 120, dbp: 70 });                         // 之後一次正常
  E.regradeOpen(db, D(6));
  assert.equal(ep.level, 'orange', 'one normal reading must not downgrade via regrade');
  assert.equal(ep.state, 'detected');
});

// ── 血壓、脈搏、血氧：7 天平均（至少 2 次）與自動結案
t('7-day average: single orange BP is pending and opens no round', () => {
  const db = db0();
  const r = add(db, D(1), { sbp: 165, dbp: 85 });
  assert.equal(r.episode, undefined); assert.ok(r.ev.pending.includes('bp')); assert.equal(r.ev.pendingLevel, 'orange');
  assert.ok(r.ev.items.bp.pending); assert.ok(r.ev.items.bp.notes.some((n) => n.includes('暫定')));
  assert.ok(db.persons[0].pending.some((x) => x.key === 'bp'));
});
t('7-day average: second reading within 7 days decides by the mean', () => {
  const db = db0();
  add(db, D(1), { sbp: 165, dbp: 85 });
  const r = add(db, D(4), { sbp: 171, dbp: 95 });
  assert.equal(r.ev.items.bp.level, 'orange'); assert.equal(r.ev.items.bp.avg.n, 2); assert.deepEqual(r.ev.items.bp.avg.mean, [168, 90]);
  assert.equal(r.episode.level, 'orange'); assert.ok(!db.persons[0].pending);
  const db2 = db0();
  add(db2, D(1), { sbp: 165, dbp: 85 });
  const r2 = add(db2, D(3), { sbp: 128, dbp: 78 });
  assert.equal(r2.ev.items.bp.level, 'yellow', 'mean 146.5/81.5 is yellow'); assert.equal(r2.episode.level, 'yellow');
  const db3 = db0();
  add(db3, D(1), { sbp: 135, dbp: 78 });
  const r3 = add(db3, D(2), { sbp: 118, dbp: 70 });
  assert.equal(r3.ev.overall, 'green'); assert.equal(db3.episodes.length, 0);
});
t('7-day average: readings 7+ days apart are not averaged', () => {
  const db = db0();
  add(db, D(1), { sbp: 165, dbp: 85 });
  const r = add(db, D(9), { sbp: 120, dbp: 70 });
  assert.ok(!r.ev.items.bp.avg);
  assert.equal(db.episodes.length, 1, 'the earlier single reading expired and opened a round');
  assert.equal(db.episodes[0].level, 'orange'); assert.ok(db.episodes[0].log[0].text.includes('7 天內未再量測'));
});
t('7-day average: pending expires after 7 days via expirePending; detection date stays the measurement date', () => {
  const db = db0();
  add(db, D(1), { sbp: 165, dbp: 85 });
  assert.equal(E.expirePending(db, D(7)), 0);
  assert.equal(E.expirePending(db, D(8, 10)), 1);
  const ep = db.episodes[0];
  assert.equal(ep.level, 'orange'); assert.equal(ep.detectedAt, D(1)); assert.equal(ep.clockStart, D(8, 10));
  assert.ok(!db.persons[0].pending); assert.equal(E.expirePending(db, D(20)), 0);
});
t('7-day average: red single reading still opens immediately', () => {
  const db = db0();
  const r = add(db, D(1), { sbp: 185, dbp: 95 });
  assert.equal(r.episode.level, 'red'); assert.deepEqual(r.ev.pending, []);
});
t('7-day average: pulse and SpO2 single abnormal pending; ARR flag not averaged', () => {
  assert.ok(item('pulse', [{ pulse: 105 }]).pending);
  assert.ok(!item('pulse', [{ pulse: 80, arr: true }]).pending);
  assert.ok(item('spo2', [{ spo2: 93 }]).pending);
  assert.ok(!item('spo2', [{ spo2: 93 }, { spo2: 93 }, { spo2: 92 }]).pending, 'three on-site retests confirm orange');
  const db = db0();
  add(db, D(1), { spo2: 93, pulse: 72 });
  const r = add(db, D(2), { spo2: 94, pulse: 75 });
  assert.equal(r.ev.items.spo2.level, 'yellow'); assert.equal(r.episode.level, 'yellow');
});
t('7-day average: MetS whose level hinges on one BP reading is pending too', () => {
  const ev = lv([{ waist: 92, sbp: 132, dbp: 80, tg: 160, hdl: 45 }]);
  assert.ok(ev.items.mets.pending); assert.equal(ev.items.mets.level, 'orange'); assert.equal(ev.overall, 'yellow', 'TG 160 keeps lipid yellow');
  const db = db0();
  add(db, D(1), { waist: 92, sbp: 132, dbp: 80, tg: 160, hdl: 45 });
  const r = add(db, D(3), { waist: 92, sbp: 120, dbp: 70, tg: 160, hdl: 45 });
  assert.equal(r.ev.items.mets.level, 'yellow', 'BP condition uses the 7-day mean (126/75)'); assert.ok(!r.ev.items.mets.pending);
});
t('auto-close: untouched non-red round closes after 2 consecutive normal sessions', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  add(db, D(3), { sbp: 125, dbp: 75 });
  add(db, D(4), { sbp: 120, dbp: 70 });
  assert.equal(ep.state, 'detected', '7-day mean still yellow, keep the round');
  add(db, D(9), { sbp: 122, dbp: 72 });
  assert.equal(ep.state, 'closed'); assert.equal(ep.close.reason, E.AUTO_CLOSE);
  assert.ok(ep.log[ep.log.length - 1].text.includes('未及通知'));
  // 已通知者不自動結案
  const db2 = db0(); const { episode: e2 } = add2(db2, D(1), { sbp: 165, dbp: 85 }); E.act(db2, e2.id, 'notify', {}, D(2));
  add(db2, D(9), { sbp: 120, dbp: 70 }); add(db2, D(10), { sbp: 121, dbp: 70 });
  assert.equal(e2.state, 'notified');
  // 紅層不自動結案
  const db3 = db0(); const { episode: e3 } = add(db3, D(1), { sbp: 185, dbp: 100 });
  add(db3, D(9), { sbp: 120, dbp: 70 }); add(db3, D(10), { sbp: 121, dbp: 70 });
  assert.equal(e3.state, 'detected');
  // 血糖等其他項目造成的輪次不自動結案
  const db4 = db0(); const { episode: e4 } = add(db4, D(1), { glucose: 130, glucoseType: '空腹' });
  add(db4, D(9), { sbp: 120, dbp: 70 }); add(db4, D(10), { sbp: 121, dbp: 70 });
  assert.equal(e4.state, 'detected');
  // 中間有異常就不算連續
  const db5 = db0(); const { episode: e5 } = add2(db5, D(1), { sbp: 165, dbp: 85 });
  add(db5, D(9), { sbp: 120, dbp: 70 }); add(db5, D(10), { sbp: 150, dbp: 70 });
  assert.equal(e5.state, 'detected');
});
t('auto-close: quality counts it as a close reason', () => {
  const db = db0();
  add2(db, D(1), { sbp: 165, dbp: 85 }); add(db, D(9), { sbp: 120, dbp: 70 }); add(db, D(10), { sbp: 121, dbp: 70 });
  assert.equal(E.quality(db, D(11), null).closeReasons[E.AUTO_CLOSE], 1);
});
t('regradeOpen auto-closes untouched rounds already followed by 2 normal sessions', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  db.measurements.push({ id: 'z1', personId: 'p1', at: D(9), sbp: 120, dbp: 70 }, { id: 'z2', personId: 'p1', at: D(10), sbp: 121, dbp: 70 });
  const ch = E.regradeOpen(db, D(11));
  assert.equal(ep.state, 'closed'); assert.equal(ep.close.reason, E.AUTO_CLOSE); assert.equal(ch.length, 1);
});
t('regradeOpen never sends handled rounds back to detect (no re-notification after an update)', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2)); E.act(db, ep.id, 'intervene', { rx: '舊處方' }, D(3));
  db.measurements.forEach((m) => { m.sbp = 185; m.dbp = 112; }); // 新規則下更高
  E.regradeOpen(db, D(4));
  assert.equal(ep.state, 'intervened'); assert.ok(ep.notify && ep.intervene); assert.equal(ep.rx.text, '舊處方');
});
t('regradeOpen does not close a round just because its basis is now a single reading', () => {
  const db = db0();
  const { episode: ep } = add(db, D(1), { glucose: 130, glucoseType: '空腹' });
  db.measurements[0].sbp = 165; db.measurements[0].dbp = 85;
  E.regradeOpen(db, D(2));
  assert.equal(ep.state, 'detected'); assert.equal(ep.level, 'orange');
});
t('evaluateTimeline: pending resolved by a later reading vs. expired', () => {
  const db = db0();
  db.measurements.push({ id: 'a', personId: 'p1', at: D(1), sbp: 165, dbp: 85 }, { id: 'b', personId: 'p1', at: D(3), sbp: 168, dbp: 88 }, { id: 'c', personId: 'p1', at: D(20), sbp: 150, dbp: 80 });
  const tl = E.evaluateTimeline(db.persons[0], E.groupSessions(db.measurements), D(30));
  assert.equal(tl[0].ev.overall, 'na', 'resolved by the next reading: not counted on its own');
  assert.equal(tl[1].ev.overall, 'orange');
  assert.equal(tl[2].ev.overall, 'yellow', 'no follow-up within 7 days: single reading counts');
  assert.equal(E.evaluateTimeline(db.persons[0], E.groupSessions(db.measurements), D(22))[2].ev.overall, 'na', 'still within 7 days');
});
t('import: pending readings older than 7 days at import time open rounds', () => {
  const rows = [['識別值', '量測時間', '收縮壓', '舒張壓'], ['A123456789', '2026-07-01 09:00', 165, 90]];
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', nationalId: 'A123456789', site: 'A' }], measurements: [], episodes: [] };
  E.importMeasurementRows(db, rows, null, null, { now: '2026-11-04T02:00:00.000Z' });
  assert.equal(db.episodes.length, 1); assert.equal(db.episodes[0].level, 'orange');
  const db2 = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', nationalId: 'A123456789', site: 'A' }], measurements: [], episodes: [] };
  E.importMeasurementRows(db2, [rows[0], ['A123456789', '2026-11-03 09:00', 165, 90]], null, null, { now: '2026-11-04T02:00:00.000Z' });
  assert.equal(db2.episodes.length, 0); assert.ok(db2.persons[0].pending.length >= 1);
});

// ── 處理中途升級不退回（紅層除外），需補通知
t('mid-round upgrade to orange keeps progress and requires a make-up notice', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 80 });
  assert.equal(ep.level, 'yellow');
  E.act(db, ep.id, 'notify', {}, D(2)); E.act(db, ep.id, 'intervene', { rx: 'x' }, D(3));
  add(db, D(20, 7), { sbp: 168, dbp: 92 }); add(db, D(20, 10), { sbp: 166, dbp: 90 });
  assert.equal(ep.level, 'orange'); assert.equal(ep.state, 'intervened', 'not sent back to detect');
  assert.ok(ep.notify && ep.intervene, 'earlier steps kept');
  assert.ok(ep.log.some((l) => l.text.includes('不退回')));
  assert.ok(E.nextStep(ep, D(20, 12)).label.startsWith('補通知'));
  assert.equal(ep.due.notify.slice(0, 10), new Date(2026, 0, 23, 23, 59).toISOString().slice(0, 10), 'orange notify deadline from upgrade date');
  assert.throws(() => E.act(db, ep.id, 'confirm', { visitDate: '2026-01-25' }, D(25)), /補通知/);
  assert.ok(ep.upgradeNotice.needRx, 'prescription already given at yellow');
  assert.throws(() => E.act(db, ep.id, 'renotify', { method: '電話' }, D(21)), /重開健康處方/);
  const rx = E.prescription(db.persons[0], ep);
  assert.ok(rx.includes('橙層'));
  E.act(db, ep.id, 'renotify', { method: '電話', note: '請就醫', rx }, D(21), '護理師');
  assert.ok(ep.upgradeNotice.done); assert.equal(ep.rx.text, rx); assert.equal(ep.rxHistory[0].text, 'x', 'old prescription kept');
  assert.ok(ep.log.some((l) => l.type === 'notified' && l.text.startsWith('補通知')) && ep.log[ep.log.length - 1].text.includes('重開健康處方'));
  assert.throws(() => E.act(db, ep.id, 'renotify', {}, D(21)), /沒有需要補/);
  assert.throws(() => E.act(db, ep.id, 'confirm', {}, D(25)), /就醫日期/, 'orange now needs a visit date');
  E.act(db, ep.id, 'confirm', { visitDate: '2026-01-25' }, D(26));
  assert.equal(ep.state, 'confirmed');
});
t('mid-round upgrade before intervention needs no extra prescription (intervene step uses the new level)', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 80 });
  E.act(db, ep.id, 'notify', {}, D(2));
  add(db, D(20, 7), { sbp: 168, dbp: 92 }); add(db, D(20, 10), { sbp: 166, dbp: 90 });
  assert.equal(ep.state, 'notified'); assert.ok(!ep.upgradeNotice.needRx);
  E.act(db, ep.id, 'renotify', {}, D(21));
  assert.ok(E.prescription(db.persons[0], ep).includes('橙層'));
});
t('mid-round upgrade to red still goes back to detect for same-day notice', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 80 });
  E.act(db, ep.id, 'notify', {}, D(2));
  add(db, D(5), { sbp: 185, dbp: 100 });
  assert.equal(ep.level, 'red'); assert.equal(ep.state, 'detected'); assert.equal(ep.notify, undefined); assert.equal(ep.upgradeNotice, undefined);
});

// ── 同場次多次血壓取平均
t('BP: readings within one session are averaged', () => {
  const r = item('bp', [{ sbp: 150, dbp: 85 }, { sbp: 170, dbp: 95 }]);
  assert.equal(r.level, 'orange'); assert.ok(r.value.includes('同場 2 次平均')); assert.deepEqual(r.data, { sbp: 160, dbp: 90 });
  const red = item('bp', [{ sbp: 185, dbp: 100 }, { sbp: 176, dbp: 98 }]);
  assert.equal(red.level, 'red', 'mean 180.5 stays red'); assert.ok(!red.provisional, 'retested: confirmed');
  assert.equal(item('bp', [{ sbp: 165, dbp: 85 }, { sbp: 150, dbp: 85 }]).level, 'yellow', 'mean 157.5 is yellow');
  assert.equal(E.sessionValue('bp', [{ sbp: 150, dbp: 85 }, { sbp: 170, dbp: 95 }])[0], 160);
});

// ── 處理中降級：最近 2 週 7 天平均皆低於本輪層級 → 降一級
t('step-down: orange round with 2 weeks of lower 7-day means drops to yellow, steps kept', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2)); E.act(db, ep.id, 'intervene', { rx: 'x' }, D(3));
  add(db, D(9), { sbp: 145, dbp: 80 }); add(db, D(12), { sbp: 142, dbp: 80 });
  assert.equal(ep.level, 'orange', 'level set less than 2 weeks ago');
  add(db, D(16), { sbp: 140, dbp: 82 });
  assert.equal(ep.level, 'yellow'); assert.equal(ep.state, 'intervened'); assert.ok(ep.notify && ep.intervene);
  assert.ok(ep.log[ep.log.length - 1].text.includes('降一級：橙 → 黃'));
  assert.ok(ep.items.find((i) => i.key === 'bp').level === 'yellow');
  E.act(db, ep.id, 'confirm', { result: '處方完成' }, D(21));
  assert.equal(ep.state, 'confirmed', 'yellow confirm needs no visit date');
});
t('step-down: blocked by any orange 7-day mean, by red, by non-vital items, or a single week of data', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  add(db, D(9), { sbp: 145, dbp: 80 }); add(db, D(12), { sbp: 175, dbp: 80 }); add(db, D(16), { sbp: 140, dbp: 82 }); add(db, D(20), { sbp: 143, dbp: 80 });
  assert.equal(ep.level, 'orange', 'D12 7-day mean (160) is orange');
  const db2 = db0(); const { episode: e2 } = add(db2, D(1), { sbp: 185, dbp: 112 });
  [9, 12, 16, 20].forEach((d) => add(db2, D(d), { sbp: 130, dbp: 80 }));
  assert.equal(e2.level, 'red');
  const db3 = db0(); const { episode: e3 } = add(db3, D(1), { glucose: 130, glucoseType: '空腹' });
  [9, 12, 16, 20].forEach((d) => add(db3, D(d), { sbp: 140, dbp: 80 }));
  assert.equal(e3.level, 'orange');
  const db4 = db0(); const { episode: e4 } = add2(db4, D(1), { sbp: 165, dbp: 85 }); E.act(db4, e4.id, 'notify', {}, D(2));
  [15, 17, 19, 21].forEach((d) => add(db4, D(d), { sbp: 145, dbp: 80 }));
  assert.equal(e4.level, 'orange', 'only one week covered');
});

// ── 尚未就醫也可進入確認
t('orange/red: "not yet visited" completes the round, schedules re-check, not counted as visit-confirmed', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2)); E.act(db, ep.id, 'intervene', { rx: 'x' }, D(3));
  E.act(db, ep.id, 'novisit', { reason: '民眾拒絕就醫', result: '3 次勸說' }, D(10), '護理師');
  assert.equal(ep.state, 'confirmed'); assert.equal(ep.confirm.type, 'noVisit'); assert.equal(ep.confirm.reason, '民眾拒絕就醫');
  assert.ok(ep.nextDue); assert.ok(ep.log[ep.log.length - 1].text.startsWith('確認：尚未就醫（民眾拒絕就醫：3 次勸說）'));
  const q = E.quality(db, D(60), null);
  assert.equal(q.orangeConfirm.n, 1); assert.equal(q.orangeConfirm.k, 0);
  const db2 = db0(); const { episode: e2 } = add2(db2, D(1), { sbp: 145, dbp: 80 });
  E.act(db2, e2.id, 'notify', {}, D(2)); E.act(db2, e2.id, 'intervene', { rx: 'x' }, D(3));
  assert.throws(() => E.act(db2, e2.id, 'novisit', {}, D(4)), /黃層不需就醫/);
  const db3 = db0(); const { episode: e3 } = add2(db3, D(1), { sbp: 165, dbp: 85 });
  assert.throws(() => E.act(db3, e3.id, 'novisit', {}, D(2)), /需先完成介入/);
  const db4 = db0(); const { episode: e4 } = add(db4, D(1), { sbp: 185, dbp: 112 });
  E.act(db4, e4.id, 'notify', {}, D(1, 10)); E.act(db4, e4.id, 'intervene', { rx: 'x' }, D(1, 11)); E.act(db4, e4.id, 'novisit', { reason: 'bogus' }, D(2));
  assert.equal(e4.confirm.reason, '已預約、尚未看診', 'unknown reason falls back'); assert.equal(e4.nextDue.slice(0, 10), new Date(2026, 0, 16, 23, 59).toISOString().slice(0, 10), 'red: 2 weeks from today');
});

// ── 健康888 要介入：已介入且有結構化生活型態諮詢紀錄
const COUNSEL = { topics: ['salt', 'exercise'], method: '面談', minutes: '15' };
t('888 intervene default: intervened AND a complete structured counseling record', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2));
  E.act(db, ep.id, 'intervene', { rx: 'x' }, D(3));
  let c = E.cascade888(db, D(4));
  assert.equal(c.intervene.n, 1); assert.equal(c.intervene.k, 0, 'prescription alone is not enough');
  E.act(db, ep.id, 'counsel', { counsel: COUNSEL }, D(5), '護理師');
  c = E.cascade888(db, D(6));
  assert.equal(c.intervene.k, 1);
  assert.equal(ep.counsel.minutes, 15); assert.ok(ep.log[ep.log.length - 1].text.includes('飲食：減鹽'));
  assert.equal(E.cascade888(db, D(6), { entry: 'notified' }).intervene.k, 1, 'other definitions still selectable');
});
t('counseling can be recorded at intervention; incomplete records are rejected', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 165, dbp: 85 });
  E.act(db, ep.id, 'notify', {}, D(2));
  assert.throws(() => E.act(db, ep.id, 'intervene', { rx: 'x', counsel: { topics: ['salt'] } }, D(3)), /不完整，缺：諮詢方式$/);
  assert.throws(() => E.act(db, ep.id, 'intervene', { rx: 'x', counsel: { method: '電話' } }, D(3)), /缺：諮詢主題$/);
  assert.equal(ep.state, 'notified', 'nothing saved on rejection');
  assert.throws(() => E.act(db, ep.id, 'counsel', { counsel: COUNSEL }, D(3)), /需先完成介入/);
  E.act(db, ep.id, 'intervene', { rx: 'x', counsel: Object.assign({}, COUNSEL, { topics: ['salt', 'bogus'] }) }, D(3));
  assert.deepEqual(ep.counsel.topics, ['salt'], 'unknown topics dropped');
  assert.equal(E.cascade888(db, D(4)).intervene.k, 1);
});
t('counseling can be added after the round is confirmed', () => {
  const db = db0();
  const { episode: ep } = add2(db, D(1), { sbp: 145, dbp: 80 });
  loop(db, ep, D(2));
  assert.equal(ep.state, 'confirmed');
  E.act(db, ep.id, 'counsel', { counsel: COUNSEL }, D(3));
  assert.ok(E.validCounsel(ep.counsel)); assert.equal(ep.counsel.goal, undefined); assert.equal(ep.counsel.readiness, undefined);
  assert.ok(E.validCounsel({ topics: ['salt'], method: '電話' }), 'minutes optional');
  assert.throws(() => E.act(db, ep.id, 'notify', {}, D(3)), /本輪已完成/);
});
t('888 settings: an older saved entry is switched once to the new definition', () => {
  assert.equal(E.settings888({ entry: 'notified', lookbackDays: 180 }).entry, 'counseled');
  assert.equal(E.settings888({ entry: 'notified', lookbackDays: 180 }).lookbackDays, 180);
  assert.equal(E.settings888({ entry: 'notified', entryV: 2 }).entry, 'notified', 'later explicit choice kept');
  assert.equal(E.settings888(null).entry, 'counseled');
});

// ── 資安：輸入驗證
t('validateMeasurement rejects implausible values', () => {
  assert.deepEqual(E.validateMeasurement({ at: '2026-01-01T00:00:00Z', sbp: 130, dbp: 80 }), []);
  assert.equal(E.validateMeasurement({ at: '2026-01-01T00:00:00Z', sbp: 1500, dbp: 80 }).length, 1);
  assert.ok(E.validateMeasurement({ at: '2026-01-01T00:00:00Z', sbp: 80, dbp: 90 })[0].includes('舒張壓'));
  assert.ok(E.validateMeasurement({ at: 'x', temp: 36 })[0].includes('時間'));
  assert.ok(E.validateMeasurement({ at: new Date(Date.now() + 864e5).toISOString(), temp: 36 })[0].includes('未來'));
});
t('validateBackup accepts generated data and rejects injection attempts', () => {
  const D2 = require('../demo.js'); const good = D2.generate(new Date(2026, 10, 3, 10));
  assert.ok(E.validateBackup(JSON.parse(JSON.stringify(good))));
  const evil = JSON.parse(JSON.stringify(good)); evil.persons[0].id = 'x" onmouseover="alert(1)';
  assert.throws(() => E.validateBackup(evil), /編號/);
  const evil2 = JSON.parse(JSON.stringify(good)); evil2.episodes[0].level = 'red);background:url(//x)';
  assert.throws(() => E.validateBackup(evil2), /層級/);
  const evil3 = JSON.parse(JSON.stringify(good)); evil3.measurements[0].sbp = '<img src=x>';
  assert.throws(() => E.validateBackup(evil3), /數值/);
  assert.throws(() => E.validateBackup({ persons: [] }), /缺少/);
});

// ── 量測匯入：院內九合一報表格式
t('import: device report layout (header on row 4, duplicate columns, 〇 flags, 餐別, min SpO2)', () => {
  const H = ['ID', '姓名', '小站編號', '生日', '性別', '量測時間', '更新時間', '時區', '收縮壓 (mmHg)', '舒張壓 (mmHg)', '脈壓差 (mmHg)', '脈搏 (BPM)', 'ARR', 'AFib', 'PC', 'IHB', '血氧 最高值 (％)', '血氧 最低值 (％)', '脈搏 最高值 (BPM)', '脈搏 最低值 (BPM)', 'ACT (LEVEL)', '血糖(mg/dL)', '餐別', '身高 (cm)', '體重 (kg)', '體重 (kg)', 'BMI', '體脂率 (%)', '總體脂量 (kg)', '肌肉率 (%)', '肌肉量 (kg)', '內臟脂肪 (LEVEL)', '骨骼肌率 (%)', '水份率 (%)', '基礎代謝率 (kcal/day)', '骨量 (kg)', '體溫 (℃)', '總膽固醇 (mg/dL)', '三酸甘油脂 (mg/dL)', '高密度脂蛋白 (mg/dL)', '低密度脂蛋白 (mg/dL)', '腰圍 (cm)'];
  const row = (id, t, o) => { const r = H.map(() => ''); const set = (h, v) => { r[H.indexOf(h)] = v; }; set('ID', id); set('姓名', '測試者'); set('生日', '1950-03-04'); set('性別', 'F'); set('量測時間', t); set('更新時間', '2026-10-30 10:00'); for (const [k, v] of Object.entries(o)) { if (k === '體重2') r[25] = v; else set(k, v); } return r; };
  const rows = [['彰化基督教醫院社區健康促進中心'], ['查詢時間：20260727-20261028'], ['個人資料', '', '', '', '', '', '', '', '血壓'], H,
    row('A123456789', new Date(2026, 9, 1, 9, 0), { '收縮壓 (mmHg)': 165, '舒張壓 (mmHg)': 88, '脈壓差 (mmHg)': 77, '脈搏 (BPM)': 72, 'ARR': '-', 'AFib': '〇', '血氧 最高值 (％)': 98, '血氧 最低值 (％)': 93, '血糖(mg/dL)': 110, '餐別': '空腹', '體重2': 60, 'BMI': 25.3, '體脂率 (%)': 31, '總體脂量 (kg)': 18.6, '體溫 (℃)': 36.5 }),
    row('B223456787', new Date(2026, 9, 2, 9, 0), { '收縮壓 (mmHg)': 120, '舒張壓 (mmHg)': 70, 'ARR': '〇', 'AFib': '-' })];
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'F', birth: '1950-03-04', nationalId: 'A123456789', site: 'A' }], measurements: [], episodes: [] };
  const r = E.importMeasurementRows(db, rows);
  assert.equal(r.headerRow, 4); assert.equal(r.added, 1); assert.deepEqual(r.unmatched, ['B2****6787']);
  const m = db.measurements[0];
  assert.equal(m.sbp, 165); assert.equal(m.pulse, 72, 'not 脈壓差'); assert.equal(m.spo2, 93, 'lowest SpO2'); assert.equal(m.arr, true, 'AFib 〇');
  assert.equal(m.glucoseType, '空腹'); assert.equal(m.weight, 60, 'the filled 體重 column'); assert.equal(m.bmi, 25.3); assert.equal(m.bodyFat, 31, 'not 總體脂量'); assert.equal(m.temp, 36.5);
  assert.equal(new Date(m.at).getDate(), 1, '量測時間, not 更新時間');
  const ev = E.evaluateSession({ sex: 'F', age: 76 }, [m]);
  assert.equal(ev.items.body.bmi, 25.3, 'device BMI used when height unknown');
  const db2 = { persons: [], measurements: [], episodes: [] };
  const r2 = E.importMeasurementRows(db2, rows, null, null, { createMissing: true });
  const db3 = { persons: [], measurements: [], episodes: [] };
  const pre = E.importMeasurementRows(db3, rows, null, null, { createMissing: true, dryRun: true });
  assert.equal(pre.added, 2); assert.equal(pre.created, 2); assert.equal(pre.people, 2);
  assert.equal(db3.persons.length + db3.measurements.length + db3.episodes.length, 0, 'dry run writes nothing');
  assert.ok(pre.columnLabels.includes('量測時間') && pre.from && pre.to);
  assert.equal(r2.created, 2); assert.equal(db2.persons[1].sex, 'F'); assert.equal(db2.persons[0].birth, '1950-03-04'); assert.equal(db2.persons[0].site, '未分據點');
});

// ── 據點名稱對照與負責護理師
t('site aliases normalise roster names', () => {
  assert.equal(E.normalizeSite('秀水頭前'), '頭前社區'); assert.equal(E.normalizeSite('金齡關懷協會-37'), '永福教會松年團契');
  assert.equal(E.normalizeSite('鶴鳴社區'), '鶴鳴社區'); assert.equal(E.normalizeSite('X站', { X站: 'Y站' }), 'Y站');
  const db = { persons: [], measurements: [], episodes: [] };
  E.mergeRoster(db, [{ name: 'a', nationalId: 'A123456789', site: '金齡關懷協會-5' }, { name: 'b', nationalId: 'B223456787', site: '金齡關懷協會-6' }]);
  assert.deepEqual([...new Set(db.persons.map((p) => p.site))], ['永福教會松年團契'], 'one site, not one per person');
});
t('parse site-nurse sheet: header detection, placeholder 新工', () => {
  const r = E.parseSiteNurseSheet([['2027年社區護理師'], ['編號', '社區', '負責護理師'], [1, '頭前社區', '陳佩君'], [2, '中庄社區', '新工'], [3, '大同社區', ' 陳佩君 ']]);
  assert.equal(r.headerRow, 2); assert.equal(r.map['大同社區'], '陳佩君'); assert.equal(r.map['中庄社區'], null);
  assert.deepEqual(r.nurses, ['陳佩君']); assert.ok(r.issues[0].includes('中庄社區'));
});
t('new rounds auto-assigned to the site nurse; open rounds reassigned with a log entry', () => {
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', site: '頭前社區' }], measurements: [], episodes: [], settings: { siteNurse: { 頭前社區: '陳佩君' } } };
  db.measurements.push({ id: 'm1', personId: 'p1', at: '2026-12-01T01:00:00Z', glucose: 130, glucoseType: '空腹' });
  const { episode: ep } = E.ingest(db, 'p1', '2026-12-01T01:00:00Z');
  assert.equal(ep.assignee, '陳佩君');
  db.settings.siteNurse = { 頭前社區: '林芷彤' };
  assert.equal(E.applySiteNurses(db, '2027-01-01T00:00:00Z', '管理者', '2027 名單'), 1);
  assert.equal(ep.assignee, '林芷彤'); assert.ok(ep.log[ep.log.length - 1].text.includes('陳佩君 → 林芷彤'));
});

// ── 期限從匯入日起算
t('import: deadlines start at import time; detection date stays the measurement date', () => {
  const rows = [['識別值', '量測時間', '收縮壓', '舒張壓'], ['A123456789', '2026-07-01 09:00', 185, 100]];
  const db = { persons: [{ id: 'p1', name: 'x', sex: 'M', birth: '1950-01-01', nationalId: 'A123456789', site: 'A' }], measurements: [], episodes: [] };
  E.importMeasurementRows(db, rows, null, null, { now: '2026-11-04T02:00:00.000Z' });
  const ep = db.episodes[0];
  assert.equal(ep.level, 'red'); assert.equal(new Date(ep.detectedAt).getMonth(), 6, 'detected in July');
  assert.ok(!E.nextStep(ep, '2026-11-04T05:00:00.000Z').overdue, 'not overdue right after import');
  assert.ok(E.nextStep(ep, '2026-11-06T05:00:00.000Z').overdue, 'red still due the same day as import');
});
t('restartClock: only untouched overdue rounds, logged', () => {
  const db = db0();
  const { episode: a } = add2(db, D(1), { sbp: 165, dbp: 85 });
  const db2 = db0(); const { episode: b2 } = add2(db2, D(1), { sbp: 165, dbp: 85 }); E.act(db2, b2.id, 'notify', {}, D(2));
  assert.equal(E.restartClock(db, D(60), null, 'x', true), 1, 'dry run counts');
  assert.equal(a.due.notify < D(60), true);
  E.restartClock(db, D(60), null, '管理者');
  assert.ok(!E.nextStep(a, D(60)).overdue); assert.ok(a.log[a.log.length - 1].text.includes('重新起算'));
  assert.equal(E.restartClock(db2, D(60)), 0, 'handled rounds keep their real timeline');
});

// ── 統計
t('wilson', () => { const w = E.wilson(8, 10); assert.ok(Math.abs(w.lo - 0.4902) < 0.001 && Math.abs(w.hi - 0.9433) < 0.001); });

// ── 名冊正規化
t('ID checksum', () => { assert.ok(E.validTwId('A123456789')); assert.ok(!E.validTwId('A123456788')); });
t('birth ROC', () => assert.equal(E.parseBirth('40.07.20').value, '1951-07-20'));
t('birth ROC comma', () => assert.equal(E.parseBirth('40,10,20').value, '1951-10-20'));
t('birth western dots', () => assert.equal(E.parseBirth('1947.06.20').value, '1947-06-20'));
t('birth +1911 twice', () => assert.equal(E.parseBirth(new Date(3858, 1, 28)).value, '1947-02-28'));
t('birth 0934 flagged', () => assert.equal(E.parseBirth('0934-10-21').value, null));
t('birth star sep', () => assert.equal(E.parseBirth('1959*10-10').value, '1959-10-10'));
t('roster: id in wrong column, meters, sex from id', () => {
  const rows = [['個案姓名＊', '性別＊', '生日＊', '身高＊', '身份識別類型＊', '識別值＊', '手機號碼', '所屬據點＊'], ['王小明', '', '1950-01-01', 1.62, 'A123456789', '1', '0912', '測試據點']];
  const r = E.parseRoster(rows, '1-測試');
  const p = r.persons[0];
  assert.equal(p.nationalId, 'A123456789'); assert.equal(p.heightCm, 162); assert.equal(p.sex, 'M');
  assert.equal(r.issues[0].issues.length, 3);
});

console.log(`${pass} passed${process.exitCode ? ', some FAILED' : ''}`);
