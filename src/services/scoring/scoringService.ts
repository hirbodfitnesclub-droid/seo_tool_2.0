/**
 * @file scoringService.ts
 * @description سرویس مدیریت و هماهنگی محاسبات الگوریتم امتیازدهی با اجرای ناهمگام در وب‌ورکر مبتنی بر موتور آجرنما دیوار-حلقه-پُرسازی
 */

// @ts-ignore - نادیده گرفتن خطای ایمپورت پسوند مخصوص وایت برای لودر ورکر
import ScoringWorker from '../../workers/scoringWorker?worker';
import { type CandidateWithTags } from '../../core/linking/fill';

/**
 * اجرای الگوریتم امتیازدهی و محاسبه کاندیداها به صورت ناهمگام در وب‌ورکر
 * @param pages لیست صفحات همراه با آیدی و دسته‌بندی‌های پارس شده
 * @param weights وزن‌های فیلتر شده دسته‌بندی پروژه
 * @returns پرامیس حاوی نگاشت آیدی صفحه به کاندیداهای متناظر
 */
export async function computeCandidatesInWorker(pages: any[], weights?: any): Promise<Map<number, CandidateWithTags[]>> {
  return new Promise((resolve, reject) => {
    try {
      const worker = new ScoringWorker();

      worker.onmessage = (e: MessageEvent) => {
        const { type, payload, error } = e.data;
        if (type === 'DONE') {
          // بازسازی شیء Map از آرایه ارسال شده توسط ورکر
          const candidatesMap = new Map<number, CandidateWithTags[]>(payload);
          resolve(candidatesMap);
          worker.terminate();
        } else if (type === 'ERROR') {
          reject(new Error(error || 'خطای ناشناخته در زمان محاسبه کاندیداها'));
          worker.terminate();
        }
      };

      worker.onerror = (err) => {
        reject(err);
        worker.terminate();
      };

      worker.postMessage({ type: 'COMPUTE', payload: { pages, weights } });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * محاسبه همزمان و تفصیلی کاندیداها به صورت ناهمگام درون ورکر با انتقال ایمپرشن‌ها و وزن‌ها
 * این متد از فرآیندهای پرهزینه IDF چشم‌پوشی کرده و ساختار سبک ورکر را مصرف می‌نماید.
 * @param pages لیست صفحات پروژه همراه با اطلاعات دسته‌بندی
 * @param weights وزن‌های ایمپرشن برای اعمال در پُرسازی درون‌حلقه‌ای
 * @returns پرامیس حاوی نگاشت کاندیداهای متناظر هر صفحه
 */
export async function computeAllInWorker(
  pages: any[],
  weights?: any
): Promise<Map<number, CandidateWithTags[]>> {
  return new Promise((resolve, reject) => {
    try {
      const worker = new ScoringWorker();

      worker.onmessage = (e: MessageEvent) => {
        const { type, payload, error } = e.data;
        if (type === 'DONE_ALL') {
          const { candidates } = payload;
          const candidatesMap = new Map<number, CandidateWithTags[]>(candidates);
          resolve(candidatesMap);
          worker.terminate();
        } else if (type === 'ERROR') {
          reject(new Error(error || 'خطای ناشناخته در محاسبات جامع ورکر'));
          worker.terminate();
        }
      };

      worker.onerror = (err) => {
        reject(err);
        worker.terminate();
      };

      worker.postMessage({ type: 'COMPUTE_ALL', payload: { pages, weights } });
    } catch (err) {
      reject(err);
    }
  });
}
