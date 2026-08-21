/* Тяжёлый поиск хода вынесен из UI-потока. importScripts работает в обычном Worker. */
importScripts('engine.js', 'ai.js?v=4');
self.onmessage = event => {
  const { id, fen, level, noise, eval: evalReq } = event.data || {};
  try {
    const engine = new self.Engine(fen);
    if (evalReq) {
      const score = self.ChessAI.quickEval(engine, evalReq.depth, evalReq.timeMs);
      self.postMessage({ id, uci: score });
      return;
    }
    const uci = self.ChessAI.selectMove(engine, level, noise);
    self.postMessage({ id, uci });
  } catch (error) {
    self.postMessage({ id, error: error && error.message ? error.message : 'AI worker error' });
  }
};
