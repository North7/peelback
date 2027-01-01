// 把算很久的東西搬到背後去算（Web Worker），主畫面才不會停住。
// fn 必須自己就完整：不能用到外面的變數或 import（會整段轉成文字送進去）。背後不能用的時候，就在原地算，結果一樣。
export function offload(fn, ...args) {
  return new Promise((ok, no) => {
    const here = () => { try { ok(fn(...args)); } catch (e) { no(e); } };
    let w;
    try {
      const url = URL.createObjectURL(new Blob([`onmessage=function(e){var r=(${fn})(...e.data),s=new Set(),f=function(x){if(ArrayBuffer.isView(x))s.add(x.buffer);else if(x&&typeof x==='object')for(var k in x)f(x[k])};f(r);postMessage(r,Array.from(s))}`], {type: 'text/javascript'}));
      w = new Worker(url);
      w.onmessage = (e) => { ok(e.data); w.terminate(); URL.revokeObjectURL(url); };
      w.onerror = (e) => { e.preventDefault?.(); w.terminate(); URL.revokeObjectURL(url); here(); };
      w.postMessage(args);
    } catch {
      w?.terminate();
      here();
    }
  });
}

// 一定要在主畫面做的事切成小段：做超過 8 毫秒就先讓畫面畫一格
let t0 = 0;
const ch = new MessageChannel(), q = [];
ch.port1.onmessage = () => q.shift()?.();
export const breathe = async () => {
  if (performance.now() - t0 < 8) return;
  await new Promise((r) => { q.push(r); ch.port2.postMessage(0); });
  t0 = performance.now();
};
