/**
 * @file scoringWorker.ts
 * @description وب‌ورکر اختصاصی جهت اجرای محاسبات سنگین الگوریتم پیونددهی دیوار-حلقه-پُرسازی در پس‌زمینه
 */

import { computeAllCandidates } from '../core/linking/engine';

self.onmessage = (e: MessageEvent) => {
  const { type, payload } = e.data;
  try {
    if (type === 'COMPUTE_ALL' || type === 'COMPUTE' || type === 'COMPUTE_CANDIDATES') {
      const candidatesMap = computeAllCandidates(payload.pages, payload.weights);

      // محدود کردن خروجی کاندیداها به ۵۰ کاندیدای برتر جهت تضمین کارایی حافظه و جلوگیری از OOM
      const candidatesArray = Array.from(candidatesMap.entries()).map(([pageId, candidates]) => {
        return [pageId, candidates.slice(0, 50)];
      });

      if (type === 'COMPUTE_ALL') {
        self.postMessage({
          type: 'DONE_ALL',
          payload: {
            candidates: candidatesArray
          }
        });
      } else {
        self.postMessage({ type: 'DONE', payload: candidatesArray });
      }
    } else {
      self.postMessage({ type: 'ERROR', error: 'دستور نامعتبر برای ورکر' });
    }
  } catch (err: any) {
    self.postMessage({ type: 'ERROR', error: err?.message || String(err) });
  }
};
