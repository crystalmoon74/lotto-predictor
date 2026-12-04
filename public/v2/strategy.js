(function (root) {
  'use strict';
  const version = '2.0.0';
  const week = 7 * 86400000;
  const cutoff = draw => Date.UTC(2002, 11, 7, 11) + (draw - 1) * week;

  function generator(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let n = Math.imul(state ^ state >>> 15, state | 1);
      n ^= n + Math.imul(n ^ n >>> 7, n | 61);
      return ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(random) {
    const pool = Array.from({ length: 45 }, (_, i) => i + 1);
    for (let i = 44; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }

  function tickets(draw, separate) {
    const random = generator(Math.imul(draw, 2654435761) ^ (separate ? 0x532af : 0x72ab1));
    const pool = separate && shuffle(random);
    return Array.from({ length: 5 }, (_, i) => {
      const six = separate ? pool.slice(i * 6, i * 6 + 6) : shuffle(random).slice(0, 6);
      return six.sort((a, b) => a - b);
    });
  }

  function portfolio(history, legacy) {
    const last = history[history.length - 1].draw_no;
    const draw = last + 1;
    return { draw, through: last, seed: draw, version, weights: { ...legacy.DEFAULT_WEIGHTS },
      sets: { v2: tickets(draw, true), random: tickets(draw, false),
        v1: legacy.predict(legacy.train(history), { seed: draw }).map(s => s.numbers) } };
  }

  function rank(ticket, result) {
    const hits = ticket.filter(n => result.numbers.includes(n)).length;
    if (hits === 6) return 1;
    if (hits === 5) return ticket.includes(result.bonus_no) ? 2 : 3;
    return hits >= 3 ? 8 - hits : 0;
  }

  function summary(records, results, key) {
    const ranks = [0, 0, 0, 0, 0, 0];
    let rounds = 0, wins = 0, count = 0;
    for (const record of records) {
      const result = results.get(record.draw);
      if (!result) continue;
      rounds++;
      const grades = record.sets[key].map(t => rank(t, result));
      if (grades.some(Boolean)) wins++;
      for (const grade of grades) ranks[grade]++;
      count += grades.length;
    }
    return { rounds, wins, count, ranks };
  }
  const api = { version, cutoff, tickets, portfolio, rank, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Strategy = api;
})(typeof self === 'undefined' ? this : self);
