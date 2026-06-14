/**
 * مسئولیت: موتور اصلی پیونددهی (Core Linking Engine) مبتنی بر معماری «دیوار → حلقه → پُرسازی»
 * بر اساس بخش ۳.۰ تا ۳.۴ سند ARCHITECTURE.md و تسک ۵ نقشه راه
 */

import { Page } from '../../db';
import { PageFeatures, parsePage } from './attributes';
import { passesWalls } from './walls';
import { assignRing } from './rings';
import { selectCandidates, CandidateWithTags } from './fill';

/**
 * دریافت ضریب وزنی برای صفحه مقصد کاندیدا به صورت کاملاً منعطف و ایمن
 */
function getWeightForPage(pageFeat: PageFeatures, weights?: any): number {
  if (!weights) return 1.0;

  // اگر وزن‌ها در قالب Map باشند
  if (weights instanceof Map) {
    if (weights.has(pageFeat.id)) {
      return weights.get(pageFeat.id) || 1.0;
    }
    const cityKey = pageFeat.city ? pageFeat.city.trim().toLowerCase() : '';
    if (cityKey && weights.has(cityKey)) return weights.get(cityKey) || 1.0;

    const countryKey = pageFeat.country ? pageFeat.country.trim().toLowerCase() : '';
    if (countryKey && weights.has(countryKey)) return weights.get(countryKey) || 1.0;
  }

  // اگر وزن‌ها به صورت آرایه‌ای از رکوردهای وزن دیتابیس باشند
  if (Array.isArray(weights)) {
    const tgtCity = pageFeat.city ? pageFeat.city.trim().toLowerCase() : null;
    const tgtCountry = pageFeat.country ? pageFeat.country.trim().toLowerCase() : null;

    if (tgtCity) {
      const match = weights.find(
        w => w && w.category_name && w.category_name.trim().toLowerCase() === tgtCity
      );
      if (match) return match.weight_value ?? match.weight ?? 1.0;
    }

    if (tgtCountry) {
      const match = weights.find(
        w => w && w.category_name && w.category_name.trim().toLowerCase() === tgtCountry
      );
      if (match) return match.weight_value ?? match.weight ?? 1.0;
    }
  }

  // اگر وزن‌ها در قالب آبجکت فلت کلید-مقدار باشند
  if (typeof weights === 'object') {
    const tgtCity = pageFeat.city ? pageFeat.city.trim().toLowerCase() : null;
    const tgtCountry = pageFeat.country ? pageFeat.country.trim().toLowerCase() : null;
    if (tgtCity && weights[tgtCity] !== undefined) return weights[tgtCity];
    if (tgtCountry && weights[tgtCountry] !== undefined) return weights[tgtCountry];
    if (weights[pageFeat.id] !== undefined) return weights[pageFeat.id];
  }

  return 1.0;
}

/**
 * محاسبه کاندیداها برای تمامی صفحات پروژه به صورت همزمان (Batch Processing)
 */
export function computeAllCandidates(
  pages: Page[],
  weights?: any
): Map<number, CandidateWithTags[]> {
  const map = new Map<number, CandidateWithTags[]>();

  // ۱. پارس اولیه تمامی صفحات برای ارتقای بازدهی و O(N) بودن ویژگی‌ها
  const parsedPages = pages.map(p => ({
    page: p,
    feat: parsePage(p)
  }));

  // ۲. مقایسه جفت به جفت (Double Loop)
  for (const src of parsedPages) {
    const ringedCandidates: { tgt: PageFeatures; ring: number; tag: string }[] = [];

    for (const tgt of parsedPages) {
      if (src.page.id === tgt.page.id) continue;

      // بررسی دیوارها (دیوارهای ۶ گانه)
      if (!passesWalls(src.feat, tgt.feat)) continue;

      // انتساب حلقه معنایی مبتنی بر نردبان شعاعی
      const ringInfo = assignRing(src.feat, tgt.feat);
      if (ringInfo) {
        ringedCandidates.push({
          tgt: tgt.feat,
          ring: ringInfo.ring,
          tag: ringInfo.tag
        });
      }
    }

    // پُرسازی کاندیداها با پایش لایه‌ای سقف‌های نرم و وزن ایمپرشن مقصد
    const weightOf = (pageId: number) => {
      const targetParsed = parsedPages.find(p => p.page.id === pageId);
      if (!targetParsed) return 1.0;
      return getWeightForPage(targetParsed.feat, weights);
    };

    const candidates = selectCandidates(src.feat, ringedCandidates, weightOf);
    map.set(src.page.id!, candidates);
  }

  return map;
}

/**
 * یافتن کاندیداهای برتر برای یک صفحه خاص به صورت ایزوله (Single Link Synthesis)
 */
export function findTopCandidates(
  sourcePage: Page,
  allPages: Page[],
  weights?: Array<{ category_name: string; weight_value: number }>
): CandidateWithTags[] {
  const srcFeat = parsePage(sourcePage);
  const ringedCandidates: { tgt: PageFeatures; ring: number; tag: string }[] = [];

  const parsedAll = allPages.map(p => ({
    page: p,
    feat: parsePage(p)
  }));

  for (const item of parsedAll) {
    if (item.page.id === sourcePage.id) continue;

    if (!passesWalls(srcFeat, item.feat)) continue;

    const ringInfo = assignRing(srcFeat, item.feat);
    if (ringInfo) {
      ringedCandidates.push({
        tgt: item.feat,
        ring: ringInfo.ring,
        tag: ringInfo.tag
      });
    }
  }

  const weightOf = (pageId: number) => {
    const targetParsed = parsedAll.find(p => p.page.id === pageId);
    if (!targetParsed) return 1.0;
    return getWeightForPage(targetParsed.feat, weights);
  };

  return selectCandidates(srcFeat, ringedCandidates, weightOf);
}
