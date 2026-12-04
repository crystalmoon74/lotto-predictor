'use strict';
const el = id => document.getElementById(id);
const storeKey = 'lotto.v2.personal.2';
const strategies = { v2: 'v2 · 중복 없는 5장', v1: 'v1 · 기본 가중치', random: '독립 무작위 5장' };
let historyRows, results, records, current, simulations, worker;
let archiveLoaded = false, mode = 'live';
const date = time => new Date(time).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
async function json(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}
function balls(sets) {
  return sets.map((ticket,i) => '<div class="row"><b>' + 'ABCDE'[i] + '</b>' +
    ticket.map(n => '<span class="ball b' + Math.floor((n-1)/10) + '">' + n + '</span>').join('') + '</div>').join('');
}
function personal() {
  const rows = JSON.parse(localStorage.getItem(storeKey) || '[]');
  if (!Array.isArray(rows)) throw Error('저장 형식 오류');
  return rows.filter(r => Number.isInteger(r.draw) && Number.isFinite(Date.parse(r.saved)) &&
    Array.isArray(r.sets) && r.sets.length === 5 && r.sets.every(t => Array.isArray(t) && t.length === 6 &&
    t.every(n => Number.isInteger(n) && n >= 1 && n <= 45)));
}
function renderPersonal() {
  try {
    const rows = personal();
    el('personal').innerHTML = rows.slice().reverse().map(r => {
      const result = results.get(r.draw);
      const grades = result && r.sets.map(t => Strategy.rank(t,result)).filter(Boolean);
      return '<details><summary>' + r.draw + '회 · ' + (result ? grades.length ? '최고 ' + Math.min(...grades) + '등' : '미당첨' : '결과 대기') +
        '</summary><p>저장 ' + date(r.saved) + ' (KST)</p>' + balls(r.sets) +
        (result ? '<p>' + r.sets.map((t,i) => 'ABCDE'[i] + ' ' + (Strategy.rank(t,result) ? Strategy.rank(t,result)+'등' : '미당첨')).join(' · ') + '</p>' : '') + '</details>';
    }).join('') || '아직 저장한 조합이 없습니다.';
    el('save').disabled = !current || Date.now() >= Strategy.cutoff(current.draw) || rows.some(r => r.draw === current.draw);
  } catch { el('personal').textContent = '이 브라우저의 저장소를 읽을 수 없습니다.'; el('save').disabled = true; }
}
function performanceView() {
  el('live').setAttribute('aria-pressed',String(mode === 'live'));
  el('back').setAttribute('aria-pressed',String(mode === 'back'));
  if (!results) return;
  if (mode === 'live' && !archiveLoaded) { el('performance').textContent = '공개 기록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'; return; }
  if (mode === 'back' && !simulations) {
    el('performance').textContent = '각 회차의 이전 데이터로 세 전략을 계산하고 있습니다.';
    if (!worker) {
      try {
        worker = new Worker('history-worker.js');
        worker.onmessage = e => { simulations = e.data; worker.terminate(); worker = null; performanceView(); };
        worker.onerror = () => { worker.terminate(); worker = null; if (mode === 'back') el('performance').textContent = '계산 실패 · 최근 52회 재현을 눌러 다시 시도하세요.'; };
        worker.postMessage(historyRows);
      } catch { el('performance').textContent = '이 환경에서 백테스트 계산을 시작할 수 없습니다.'; }
    }
    return;
  }
  const rows = mode === 'live' ? records : simulations;
  const stats = Object.keys(strategies).map(key => [strategies[key],Strategy.summary(rows,results,key)]);
  const completed = stats[0][1].rounds;
  const rate = (a,b) => b ? (100*a/b).toFixed(1)+'%' : '—';
  const body = stats.map(([label,s]) => '<tr><th scope="row">'+label+'</th><td>'+s.wins+' / '+s.rounds+'회 · '+rate(s.wins,s.rounds)+'</td><td>'+
    (s.count-s.ranks[0])+' / '+s.count+'장 · '+rate(s.count-s.ranks[0],s.count)+'</td><td>'+s.ranks.slice(1).join(' / ')+'</td></tr>').join('');
  el('performance').innerHTML = '<p>' + (mode === 'live' ? '추첨 전 공개 기록 '+rows.length+'회 · 채점 완료 '+completed+'회' :
    '과거 결과로 재현한 '+completed+'회 · 각 전략의 회차별 기본 5장') + '</p><div class="scroll"><table><thead><tr><th>전략</th><th>당첨 회차 · 비율</th><th>당첨 장수 · 비율</th><th>1 / 2 / 3 / 4 / 5등 (장)</th></tr></thead><tbody>'+body+'</tbody></table></div>'+
    (mode === 'live' && rows.length ? '<details><summary>공개 기록 보기</summary>'+rows.slice().reverse().map(r => '<details><summary>'+r.draw+'회 · '+date(r.saved)+' KST</summary>'+
      Object.entries(strategies).map(([k,name]) => '<b>'+name+'</b>'+balls(r.sets[k])).join('')+'</details>').join('')+'</details>' : '');
}
el('live').onclick = () => { mode = 'live'; performanceView(); };
el('back').onclick = () => { mode = 'back'; performanceView(); };
el('save').onclick = () => {
  if (!current || Date.now() >= Strategy.cutoff(current.draw)) { el('save').disabled = true; el('message').textContent = '이 회차의 저장 시간이 지났습니다.'; return; }
  try {
    const rows = personal();
    if (!rows.some(r => r.draw === current.draw)) rows.push({draw:current.draw,version:current.version,seed:current.draw,saved:new Date().toISOString(),sets:current.sets});
    localStorage.setItem(storeKey,JSON.stringify(rows));
    renderPersonal(); el('message').textContent = '내 선택 기록에 저장했습니다.';
  } catch { el('message').textContent = '브라우저에 저장하지 못했습니다.'; }
};
el('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(current.draw+'회\n'+current.sets.map(t => t.join(', ')).join('\n')); el('message').textContent = '5장을 복사했습니다.'; }
  catch { el('message').textContent = '복사할 수 없습니다. 화면의 번호를 선택해 주세요.'; }
};
async function load() {
  try {
    const archive = json('records.json').then(rows => { records = rows; archiveLoaded = true; }).catch(() => { records = []; });
    let data;
    try { data = (await json('../api/draws')).draws; } catch { /* Pages serves the static snapshot. */ }
    if (!data?.length) { try { data = await json('../data/all.json'); } catch { data = []; } }
    const latest = rows => rows.reduce((max,r) => Math.max(max,r.draw_no),0);
    if (!data.length || Date.now() >= Strategy.cutoff(latest(data)+1)) {
      try { const fresh = await json('https://smok95.github.io/lotto/results/all.json'); if (latest(fresh) >= latest(data)) data = fresh; } catch { /* Keep the last available results. */ }
    }
    if (!data.length) throw Error('empty');
    historyRows = data.sort((a,b) => a.draw_no-b.draw_no);
    results = new Map(historyRows.map(d => [d.draw_no,d]));
    await archive;
    const draw = latest(historyRows)+1, close = Strategy.cutoff(draw);
    const frozen = records.find(r => r.draw === draw);
    el('draw').textContent = draw+'회 추천';
    el('date').textContent = date(close)+' KST 마감';
    if (Date.now() < close) {
      current = { draw, version:frozen?.version || Strategy.version, sets:frozen?.sets.v2 || Strategy.tickets(draw,true) };
      el('sets').innerHTML = balls(current.sets);
      el('copy').disabled = false;
      el('message').textContent = frozen ? '추첨 전 공개 기록 · '+date(frozen.saved)+' KST' : '이 회차의 공개 기록을 아직 확인할 수 없습니다.';
      setTimeout(() => { el('save').disabled = true; el('message').textContent = '이번 회차가 마감되었습니다.'; },close-Date.now());
    } else { el('message').textContent = '이 회차가 마감되었습니다. 새 결과 반영 후 다음 추천을 표시합니다.'; }
    renderPersonal(); performanceView();
  } catch { el('draw').textContent = '회차 정보를 불러오지 못했습니다'; el('performance').textContent = '연결을 확인한 뒤 새로고침해 주세요.'; }
}
load();
