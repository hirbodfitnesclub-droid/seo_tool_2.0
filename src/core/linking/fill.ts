/**
 * مسئولیت: لایه پُرسازی (Fill) جهت گزینش نهایی کاندیداها از بین فیلترشدگان دیوارها
 * مطابق محاسبات بخش ۳.۴ سند ARCHITECTURE.md و تسک ۵ نقشه راه
 */

import { PageFeatures, isFieldMatch } from './attributes';
import { MONTH_TO_SEASON } from './dictionaries';

export interface CandidateWithTags {
  page_id: number;
  title: string;
  score: number;              // امتیاز مشتق شده از حلقه (حلقه کوچک‌تر = امتیاز بیشتر)
  matched_tags: string[];     // حاوی تک‌آرایه‌ای از رابطه برای سازگاری قبلی
  ring?: number;              // حلقه تخصیص یافته: 0 | 1 | 2 | 3 | 3.5 | 4 | 4.5
  relation_tag?: string;      // برچسب رابطه (HUB_CITY, TWIN, TIME, ...)
  origin_bonus?: number;      // مقدار صفر پیش‌فرض برای سازگاری
  destination_bonus?: number; // مقدار صفر پیش‌فرض برای سازگاری
}

/**
 * دریافت امتیاز متناظر با شماره حلقه برای سازگاری با ساختار سورت‌های گذشته (Downstream)
 */
export function getScoreForRing(ring: number): number {
  if (ring === 0) return 100;
  if (ring === 1) return 90;
  if (ring === 2) return 80;
  if (ring === 3) return 70;
  if (ring === 3.5) return 60;
  if (ring === 4) return 50;
  if (ring === 4.5) return 40;
  return 30; // مقدار پیش‌فرض نهایی
}

/**
 * قانون پیج نماینده (به استثنای موارد پرتقاضای نوروز، محرم و صفر)
 */
export function isHighDemandOccasion(tgt: PageFeatures): boolean {
  const normTitle = (tgt.title || '').trim().toLowerCase();
  const normOccasion = (tgt.occasion || '').trim().toLowerCase();
  
  const keywords = ['نوروز', 'محرم', 'صفر'];
  return keywords.some(keyword => normTitle.includes(keyword) || normOccasion.includes(keyword));
}

/**
 * الگوریتم پُرسازی لایه‌ای تا سقف ۲۰-۳۰ کاندیدا
 */
export function selectCandidates(
  srcFeat: PageFeatures,
  ringedCandidates: { tgt: PageFeatures; ring: number; tag: string }[],
  weightOf: (pageId: number) => number
): CandidateWithTags[] {
  // ۱. پیاده‌سازی سورت مرکب: حلقه صعودی -> وزن ایمپرشن نزولی -> شناسه صفحه صعودی برای پایداری سورت
  const sorted = [...ringedCandidates].sort((a, b) => {
    if (a.ring !== b.ring) {
      return a.ring - b.ring;
    }
    const weightA = weightOf(a.tgt.id);
    const weightB = weightOf(b.tgt.id);
    if (weightB !== weightA) {
      return weightB - weightA;
    }
    return a.tgt.id - b.tgt.id;
  });

  // تعریف مجموعه‌ها و دیکشنری‌ها برای پایش سقف‌های نرم به صورت جداگانه
  const accepted: { tgt: PageFeatures; ring: number; tag: string }[] = [];
  const skippedForSoftCaps: { tgt: PageFeatures; ring: number; tag: string }[] = [];

  // محاسبه پیش‌فرص حضور هاب یا والدهای زمانی در کل بستر کاندیداها جهت اعمال قانون نماینده
  // اگر صفحه‌ای با سطح فصل وجود دارد (season پر و month خالی)، ترجیح می‌دهیم ماه حذف شود
  // هم‌مقصد بودنِ دو صفحه (شهر یکسان، یا — وقتی شهر نیست — کشور یکسان)
  const isSameDest = (a: PageFeatures, b: PageFeatures): boolean =>
    (a.city !== null && b.city !== null && isFieldMatch(a.city, b.city)) ||
    (a.city === null && b.city === null && a.country !== null && b.country !== null && isFieldMatch(a.country, b.country));

  // قانون نماینده فقط «درونِ همان مقصد» اعمال می‌شود:
  // صفحهٔ سطح‌فصلِ همان مقصد، ماه‌های همان فصلِ همان مقصد را پوشش می‌دهد.
  // (قبلاً این بررسی سراسری بود و مثلاً «کیش زمستان» ماه‌های زمستانِ «قشم» را حذف می‌کرد.)
  const hasSeasonLevelPageForDest = (item: { tgt: PageFeatures }): boolean => {
    return sorted.some(c =>
      c.tgt.season === item.tgt.season &&
      c.tgt.month === null &&
      isSameDest(c.tgt, item.tgt)
    );
  };

  // شمارنده‌ها برای اعمال محدودیت برچسب‌ها و فصول در هر تگ به صورت پویا
  const ringLessThanOrEqualOneCount = () => accepted.filter(c => c.ring <= 1).length;
  const tagCounts: Record<string, number> = {};

  const canAcceptWithSoftCaps = (item: { tgt: PageFeatures; ring: number; tag: string }): boolean => {
    // بررسی قانون نماینده در بعد زمان
    if (item.tgt.month !== null && item.tgt.season !== null) {
      if (hasSeasonLevelPageForDest(item) && !isHighDemandOccasion(item.tgt)) {
        return false; // حذف ماه به علت حضور صفحهٔ فصل به عنوان نماینده اصلی
      }
    }

    // سقف نرم حلقه‌های درونی (حلقه ۱ و کمتر) تا حداکثر ۱۶ اسلات
    if (item.ring <= 1) {
      if (ringLessThanOrEqualOneCount() >= 16) {
        return false;
      }
    }

    // سقف نرم کاندیداهای متناظر با هر تگ رابطه‌ای تا سقف ۱۰ کاندیدا
    const currentTagCount = tagCounts[item.tag] || 0;
    if (currentTagCount >= 10) {
      return false;
    }

    return true;
  };

  // گام اول: لوپ زدن با در نظر گرفتن تمام سقف‌های نرم تفصیلی
  for (const item of sorted) {
    if (accepted.length >= 30) {
      break;
    }

    if (canAcceptWithSoftCaps(item)) {
      accepted.push(item);
      tagCounts[item.tag] = (tagCounts[item.tag] || 0) + 1;
    } else {
      // نگهداری برای راند بعدی در صورت برآورده نشدن سقف حداقلی متناظر کاندیداها
      skippedForSoftCaps.push(item);
    }
  }

  // گام دوم: اگر به تارگت ۲۵ ثابتی نرسیدیم، نرمال‌سازی می‌کنیم و اسلات‌ها را بدون سقف نرم (صرفاً تا ۳۰ کاندیدا) پر می‌کنیم
  if (accepted.length < 25 && skippedForSoftCaps.length > 0) {
    for (const item of skippedForSoftCaps) {
      if (accepted.length >= 25) {
        break; // گام پر کردن تکمیلی تا رسیدن به هدف نرم ۲۵
      }

      // در پر سازی تکمیلی نیز قانون نماینده زمانی باید اعمال شود تا کیفیت حفظ گردد
      if (item.tgt.month !== null && item.tgt.season !== null) {
        if (hasSeasonLevelPageForDest(item) && !isHighDemandOccasion(item.tgt)) {
          continue; // ماه همچنان به دلیل وجود فصل نماینده فیلتر است
        }
      }

      accepted.push(item);
    }
  }

  // ۳. قالب‌بندی و تبدیل به اینترفیس CandidateWithTags استاندارد
  return accepted.map(item => {
    const score = getScoreForRing(item.ring);
    return {
      page_id: item.tgt.id,
      title: item.tgt.title,
      score,
      matched_tags: [item.tag],
      ring: item.ring,
      relation_tag: item.tag,
      origin_bonus: 0,
      destination_bonus: 0
    };
  });
}
