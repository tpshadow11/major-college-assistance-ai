const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const src = ['data.js', 'engine.js', 'transfer.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
const { solve, solveTransfer, key, OCC_ROWS, REQS } = new Function(src + ';return {solve,solveTransfer,key,OCC_ROWS,REQS};')();

let n = 0;
const term = (season, year, codes, school = '') => ({ id: season + year + school, season, year, school, status: 'done',
  courses: codes.map(code => ({ id: 'c' + ++n, code, units: 4, grade: '' })) });
const occ = (season, year, codes) => term(season, year, codes, 'occ');
const calc = () => occ('Fall', 2024, ['MATH A180', 'MATH A185', 'MATH A280', 'MATH A285']);
const full = () => ({ terms: [calc(),
  term('Fall', 2025, ['MATH 110', 'MATH 55', 'ENGIN 7', 'MATH 113', 'MATH 128A', 'MATH 104', 'MATH 185', 'DATA C8', 'COMPSCI 61B', 'EL ENG 66', 'EL ENG 64']),
  term('Spring', 2026, ['DATA C100', 'DATA C140', 'COMPSCI 188', 'EL ENG 120', 'EECS 127', 'EECS 151', 'STAT 154', 'JOURN 124', 'DIGHUM 100'])] });
const drop = (plan, code) => { plan.terms.forEach(t => t.courses = t.courses.filter(c => c.code !== code)); return plan; };

test('a full plan covers the major and both minors', () => assert.equal(solve(full()).missing.length, 0));
test('OCC calculus fills the Berkeley lower division math', () => {
  const r = solve({ terms: [calc()] });
  for (const id of ['m51', 'm52', 'm53', 'm54']) assert.ok(r.fill[id], id);
});
test('the strict overlap rule blocks sharing between minors', () => {
  assert.equal(solve(drop(full(), 'JOURN 124')).missing.length, 1);
  assert.equal(solve(drop(full(), 'JOURN 124'), { strict: false }).missing.length, 0);
});
test('a D does not count for the Data Science minor', () => {
  const p = full(); p.terms[2].courses[0].grade = 'D';
  assert.ok(solve(p).missing.some(r => r.id === 'dg0'));
});
test('minors can be turned off', () => assert.equal(solve(full(), { off: ['eecs', 'ds'] }).REQ.length, 13));
test('two years of high school language meets IGETC 6A', () => {
  const p = { terms: [calc()] };
  assert.ok(!solveTransfer(p, {}).fill.g6);
  assert.ok(solveTransfer(p, { lang: 'hs2' }).fill.g6);
});
test('IGETC area 4 needs two different subjects', () => {
  const open = codes => solveTransfer({ terms: [occ('Fall', 2024, codes)] }, {}).open.map(s => s.id);
  assert.ok(open(['PSYC A100', 'PSYC A185']).includes('g4b'));
  assert.ok(!open(['PSYC A100', 'ECON A170']).includes('g4b'));
});
test('a course counts for an area only from its approval term', () => {
  const eth = y => solveTransfer({ terms: [occ('Spring', y, ['PSYC A100', 'ECON A170', 'ETHS A100'])] }, { eth: true }).fill.g7;
  assert.ok(!eth(2023)); assert.ok(eth(2024));
});
test('course names are normalised', () => { assert.equal(key('CS 188'), 'COMPSCI 188'); assert.equal(key('EECS 16A'), 'EL ENG 66'); });
test('data counts match the README', () => { assert.equal(OCC_ROWS.length, 723); assert.equal(REQS.length, 27); });
