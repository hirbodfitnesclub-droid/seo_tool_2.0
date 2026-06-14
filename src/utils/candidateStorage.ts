import { db, type Page } from '../db';
import * as candidateRepository from '../repositories/candidateRepository';
import { computeAllInWorker } from '../services/scoring/scoringService';
import { computeAllCandidates } from '../core/linking/engine';
import { type CandidateWithTags } from '../core/linking/fill';

// آستانه انتخاب موتور پردازش: زیر این مقدار، اجرای مستقیم روی Main Thread (Fast-Track)
const SCORING_WORKER_THRESHOLD = 1000;

/**
 * محاسبه و ذخیره کاندیداهای برتر برای تمام صفحات یک پروژه با استفاده از وب‌ورکر یا اجرای مستقیم روی تِرد اصلی
 */
export async function computeAndStoreCandidates(
  projectId: number,
  pages: Page[],
  weights: Record<string, number>,
  _mode: 'linear' | 'weighted'
): Promise<void> {

  // ۱. تبدیل صفحات به ساختار پایدار قابل خوانش توسط موتور پیوندهای جدید
  const pagesWithId = pages.map(p => ({
    id: p.id!,
    project_id: p.project_id,
    title: p.title,
    categories: p.categories
  }));

  // ۲. گزینش مسیر بهینه پردازش
  let candidatesMap: Map<number, CandidateWithTags[]>;

  if (pagesWithId.length <= SCORING_WORKER_THRESHOLD) {
    // ── Fast-Track: اجرای هماهنگ و مستقیم روی تِرد اصلی ──
    const rawCandidatesMap = computeAllCandidates(pagesWithId, weights);

    candidatesMap = new Map<number, CandidateWithTags[]>(
      Array.from(rawCandidatesMap.entries()).map(([pageId, list]) => [
        pageId,
        list.slice(0, 50)
      ])
    );
  } else {
    // ── Heavy-Track: ارسال موازی به وب‌ورکر پس‌زمینه ──
    candidatesMap = await computeAllInWorker(pagesWithId, weights);
  }

  // ثبت لاگ پایگاه داده در کنسول سیستم
  console.log('[LinkMesh Engine] Path selected:', pagesWithId.length, pagesWithId.length <= SCORING_WORKER_THRESHOLD ? 'fast' : 'heavy');

  // ۳. آماده‌سازی رکوردهای ذخیره‌سازی جامع
  const now = new Date().toISOString();
  const records = Array.from(candidatesMap.entries()).map(([pageId, list]) => ({
    project_id: projectId,
    source_page_id: pageId,
    candidate_list: JSON.stringify(list),
    computed_at: now
  }));

  // ۴. تراکنش واحد جهت ذخیره اتمیک همه‌جانبه داده‌ها
  await db.transaction('rw', [db.candidates], async () => {
    // حذف پیوندهای فرسوده قبلی پروژه
    await candidateRepository.clearByProject(projectId);

    // افزودن گروهی کاندیداهای پردازش شده جدید
    await candidateRepository.bulkAdd(records);
  });
}
