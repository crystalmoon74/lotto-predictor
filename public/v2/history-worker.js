importScripts('../model.js', 'strategy.js');
self.onmessage = ({ data }) => {
  const rows = [];
  for (let i = Math.max(50, data.length - 52); i < data.length; i++) {
    rows.push(Strategy.portfolio(data.slice(0, i), LottoModel));
  }
  self.postMessage(rows);
};
