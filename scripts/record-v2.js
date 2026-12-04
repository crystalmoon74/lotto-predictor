'use strict';
const fs = require('node:fs');
const path = require('node:path');
const model = require('../public/model');
const strategy = require('../public/v2/strategy');
const filename = path.join(__dirname, '../public/v2/records.json');
const history = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).sort((a,b) => a.draw_no - b.draw_no);
if (!history.length || history.some((d,i) => d.draw_no !== i + 1 || d.numbers.length !== 6 ||
    new Set([...d.numbers,d.bonus_no]).size !== 7 ||
    [...d.numbers,d.bonus_no].some(n => !Number.isInteger(n) || n < 1 || n > 45))) {
  throw new Error('회차 데이터 검증 실패');
}
const draw = history.length + 1;
const records = JSON.parse(fs.readFileSync(filename, 'utf8'));
if (!records.some(r => r.draw === draw) && Date.now() < strategy.cutoff(draw) &&
    Date.now() > strategy.cutoff(draw - 1) + 45 * 60000) {
  const record = strategy.portfolio(history, model);
  const saved = Date.now();
  if (saved < strategy.cutoff(draw)) {
    records.push({ ...record, saved: new Date(saved).toISOString() });
    fs.writeFileSync(filename, JSON.stringify(records, null, 2) + '\n');
  }
}
