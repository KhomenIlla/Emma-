/* Тяжёлый поиск хода вынесен из UI-потока. importScripts работает в обычном Worker. */
importScripts('engine.js', 'ai.js?v=2');
self.onmessage = event => {
  const { id, fen, level } = event.data || {};
  try {
    const engine = new self.Engine(fen);
    const uci = self.ChessAI.selectMove(engine, level);
    self.postMessage({ id, uci });
  } catch (error) {
    self.postMessage({ id, error: error && error.message ? error.message : 'AI worker error' });
  }
};
