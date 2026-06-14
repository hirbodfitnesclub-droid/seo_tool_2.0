import { applyQuotaLens, sortByFinalScore, FinalCandidate, QuotaAllocation } from '../quota/quotaService';

/**
 * @file lensPipeline.ts
 * @description پایپ‌لاین ترکیبی تک‌مرجع برای ادغام عینک زمانی (Temporal Boost) و عینک سهمیه (Quota Lens).
 */

function getMonthIndexFromTitle(title: string): number {
  if (!title) return -1;
  const normalized = title.trim();
  if (normalized.includes('نوروز') || normalized.includes('نوروزی')) {
    return 0; // فروردین
  }
  const months = [
    'فروردین', 'اردیبهشت', 'خرداد',
    'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر',
    'دی', 'بهمن', 'اسفند'
  ];
  for (let i = 0; i < months.length; i++) {
    if (normalized.includes(months[i])) {
      return i;
    }
  }
  return -1;
}

/**
 * تشخیص می‌دهد که آیا یک کاندیدا تور مبدأ دار است یا خیر.
 */
function isOriginTour(candidate: any): boolean {
  if (!candidate) return false;

  const title = candidate.title || '';
  if (title.includes(' از ')) {
    return true;
  }

  let categories = candidate.categories;
  if (typeof categories === 'string') {
    try {
      categories = JSON.parse(categories);
    } catch {
      categories = null;
    }
  }

  if (categories && typeof categories === 'object') {
    const origin = categories['شهر_یا_استان_مبدا'];
    const hasOrigin = typeof origin === 'string' && origin.trim() !== '' && origin !== 'null';
    if (hasOrigin) {
      return true;
    }
  }

  return false;
}

/**
 * تشخیص می‌دهد که آیا یک کاندیدا تور زمان‌دار، فصلی یا مناسبتی است یا خیر.
 */
function isTemporalTour(candidate: any): boolean {
  if (!candidate) return false;

  const title = candidate.title || '';
  const normalizedTitle = title.trim();

  const months = [
    'فروردین', 'اردیبهشت', 'خرداد',
    'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر',
    'دی', 'بهمن', 'اسفند'
  ];
  const seasons = ['بهار', 'بهاری', 'تابستان', 'تابستانی', 'پاییز', 'پاییزی', 'زمستان', 'زمستانی'];
  const occasions = ['نوروز', 'نوروزی', 'یلدا', 'شب چله', 'کریسمس'];

  const hasMonth = months.some(m => normalizedTitle.includes(m));
  const hasSeason = seasons.some(s => normalizedTitle.includes(s));
  const hasOccasionKw = occasions.some(o => normalizedTitle.includes(o));

  if (hasMonth || hasSeason || hasOccasionKw) {
    return true;
  }

  let categories = candidate.categories;
  if (typeof categories === 'string') {
    try {
      categories = JSON.parse(categories);
    } catch {
      categories = null;
    }
  }

  if (categories && typeof categories === 'object') {
    const holiday = categories['تعطیلات_خاص_تقویمی'];
    const event = categories['رویداد_یا_مناسبت_خاص'];
    
    const hasHoliday = typeof holiday === 'string' && holiday.trim() !== '' && holiday !== 'null';
    const hasEvent = typeof event === 'string' && event.trim() !== '' && event !== 'null';
    
    if (hasHoliday || hasEvent) {
      return true;
    }
  }

  return false;
}

/**
 * استخراج مقصد از عنوان صفحه
 */
function extractDestinationFromTitle(title: string): string {
  if (!title) return '';
  let clean = title.trim();
  if (clean.startsWith('تورهای ')) {
    clean = clean.substring(7);
  } else if (clean.startsWith('تور ')) {
    clean = clean.substring(4);
  }

  const delimiters = [
    ' از ',
    ' با ',
    ' ویژه ',
    ' هتل ',
    ' اقامتگاه ',
    ' ارزان ',
    ' لوکس ',
    ' لحظه آخری ',
  ];

  for (const del of delimiters) {
    const idx = clean.indexOf(del);
    if (idx !== -1) {
      clean = clean.substring(0, idx);
    }
  }

  clean = clean.replace(/\d+\s*ستاره/g, '');
  clean = clean.replace(/\d+/g, '');

  const temporalKeywords = [
    'فروردین', 'اردیبهشت', 'خرداد',
    'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر',
    'دی', 'بهمن', 'اسفند',
    'بهار', 'بهاری', 'تابستان', 'تابستانی', 'پاییز', 'پاییزی', 'زمستان', 'زمستانی',
    'نوروز', 'نوروزی', 'یلدا', 'شب چله', 'کریسمس'
  ];

  for (const kw of temporalKeywords) {
    const regex = new RegExp(`\\s*${kw}\\s*`, 'g');
    clean = clean.replace(regex, ' ');
  }

  return clean.trim();
}

/**
 * بررسی همسانی مقصد صفحه با مقصد کاندیدا
 */
function isSameDestination(sourcePageTitle: string, candCity: string, candCountry: string): boolean {
  if (!sourcePageTitle) return false;
  const sourceDest = extractDestinationFromTitle(sourcePageTitle).trim();
  if (!sourceDest) return false;

  const cleanCity = candCity.trim();
  const cleanCountry = candCountry.trim();

  if (cleanCity && (cleanCity === sourceDest || sourceDest.includes(cleanCity) || cleanCity.includes(sourceDest))) {
    return true;
  }
  if (cleanCountry && (cleanCountry === sourceDest || sourceDest.includes(cleanCountry) || cleanCountry.includes(sourceDest))) {
    return true;
  }

  if (cleanCity && sourcePageTitle.includes(cleanCity)) {
    return true;
  }
  if (cleanCountry && sourcePageTitle.includes(cleanCountry)) {
    return true;
  }

  return false;
}

/**
 * اعمال سقف ۴ تایی برای تورهای زمان‌دار/مناسبتی در حالت روشن بودن لایو (temporal)
 */
function limitTemporalTours(list: any[], hasTemporal: boolean): any[] {
  if (!hasTemporal) return list;
  let temporalCount = 0;
  return list.filter((c) => {
    if (isTemporalTour(c)) {
      if (temporalCount < 4) {
        temporalCount++;
        return true;
      }
      return false;
    }
    return true;
  });
}

export function buildFinalCandidateList(params: {
  candidates: any[];
  sourcePageId: number;
  sourcePageTitle?: string;
  useImpressionBonus?: boolean;
  quotaFilterEnabled?: boolean;
  temporal?: any;
  quota?: {
    allocation: QuotaAllocation;
  };
}): FinalCandidate[] {
  const { sourcePageId, quota, sourcePageTitle, useImpressionBonus, quotaFilterEnabled } = params;

  const isSourcePageTemporal = sourcePageTitle ? isTemporalTour({ title: sourcePageTitle }) : false;
  const isSourcePageOrigin = sourcePageTitle ? isOriginTour({ title: sourcePageTitle }) : false;

  // ۱. تعیین ماه مبنا بر اساس وضعیت
  let baseMonthIdx = -1;
  if (sourcePageTitle) {
    baseMonthIdx = getMonthIndexFromTitle(sourcePageTitle);
  }

  // ۲. اعمال فیلترینگ سخت ماه روی کاندیداها و فیلترینگ مناسبتی در صورت عدم حضور لایو
  const candidates = (params.candidates || []).filter((c) => {
    // اگر حالت لایو فعال نبود، تورهای مناسبتی هارد فیلتر (حذف) شوند
    if (!params.temporal && isTemporalTour(c) && !isSourcePageTemporal) {
      return false;
    }

    if (baseMonthIdx !== -1) {
      const cMonthIdx = getMonthIndexFromTitle(c.title || '');
      if (cMonthIdx !== -1 && cMonthIdx < baseMonthIdx) {
        return false;
      }
    }
    return true;
  });

  // اگر سهمیه فعال نباشد
  if (!quota) {
    const listWithScore = candidates.map((c) => ({
      ...c,
      finalScore: typeof c.score === 'number' ? c.score : 0,
      quotaLabel: 'unmanaged' as const,
    }));

    const sorted = [...listWithScore].sort((a, b) => {
      const scoreA = typeof a.finalScore === 'number' ? a.finalScore : 0;
      const scoreB = typeof b.finalScore === 'number' ? b.finalScore : 0;
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      return (a.page_id || 0) - (b.page_id || 0);
    });
    return limitTemporalTours(sorted, false);
  }

  // اگر سهمیه فعال باشد
  let currentList = [...candidates];

  // اعمال لنز فیلترینگ و ضریب‌دهی سهمیه‌بندی
  const listWithQuota = applyQuotaLens(currentList, sourcePageId, quota.allocation, quotaFilterEnabled !== false);

  // هارد فیلتر برای تورهای مبدأ دار
  const filteredQuotaList = listWithQuota.filter((c: any) => {
    if (isOriginTour(c)) {
      if (isSourcePageOrigin) {
        return true; // استثنا: اگر صفحه سورس خودش مبدأ اختصاصی دارد، کاندیداهای مبدأدار حذف نمیشوند
      }
      const iWeight = typeof c.impressionWeight === 'number' ? c.impressionWeight : 1.0;
      return iWeight >= 1.5; // فقط در صورت داشتن ایمپرشنِ بسیار بالا مجاز به عبور است
    }
    return true; // تورهای عمومی همیشه عبور میکنند
  });

  // اعمال سقف ۲ تایی تورهای مبدأدار در صفحات زماندار (Pre-Bonus Filter Pass)
  const allowedOriginPageIds = new Set<number>();
  if (isSourcePageTemporal) {
    const originTours = filteredQuotaList.filter(isOriginTour);
    const sortedOriginTours = [...originTours].sort((a, b) => {
      const weightA = typeof a.impressionWeight === 'number' ? a.impressionWeight : 1.0;
      const weightB = typeof b.impressionWeight === 'number' ? b.impressionWeight : 1.0;
      return weightB - weightA;
    });
    sortedOriginTours.slice(0, 2).forEach((c) => {
      if (c.page_id !== undefined) {
        allowedOriginPageIds.add(c.page_id);
      }
    });
  }

  const listReadyForScoring = filteredQuotaList.filter((c: any) => {
    if (isSourcePageTemporal && isOriginTour(c)) {
      return allowedOriginPageIds.has(c.page_id);
    }
    return true; // تورهای عمومی یا در صورت زماندار نبودن سورس، همیشه عبور میکنند
  });

  // محاسبه امتیاز نهایی ترکیبی (finalScore) بدون Temporal Multiplier
  const finalList = listReadyForScoring.map((c: any) => {
    const baseScore = typeof c.score === 'number' ? c.score : 0;
    const iWeight = typeof c.impressionWeight === 'number' ? c.impressionWeight : 1;
    const finalScore = baseScore * iWeight;

    return {
      ...c,
      finalScore,
    };
  });

  // مرتب‌سازی نهایی، تعیین امتیاز نهایی و دیکتاتوری کامل پایپ‌لاین
  let sortedFinal = [...finalList].sort((a, b) => {
    const scoreA = typeof a.finalScore === 'number' ? a.finalScore : 0;
    const scoreB = typeof b.finalScore === 'number' ? b.finalScore : 0;
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return (a.page_id || 0) - (b.page_id || 0);
  });

  // اعمال ضریب ۱.۲ برای ۲۰ کاندیدای اول تحت شرایط ذکر شده
  if (quota && useImpressionBonus) {
    const top20 = sortedFinal.slice(0, 20);
    const rest = sortedFinal.slice(20);

    const boostedTop20 = top20.map((c) => {
      const iWeight = typeof c.impressionWeight === 'number' ? c.impressionWeight : 1;
      const title = c.title || '';
      const isHotel = title.includes('هتل') || title.includes('اقامتگاه') || /\d+\s*ستاره/.test(title);

      let categories = c.categories;
      if (typeof categories === 'string') {
        try {
          categories = JSON.parse(categories);
        } catch {
          categories = {};
        }
      }
      const candCity = (c.city || (categories && typeof categories === 'object' ? categories['شهر_یا_جزیره_مقصد'] : '') as string || '').trim();
      const candCountry = (c.country || (categories && typeof categories === 'object' ? categories['کشور_مقصد'] : '') as string || '').trim();

      const sameDest = sourcePageTitle ? isSameDestination(sourcePageTitle, candCity, candCountry) : false;

      if (iWeight >= 1.5 && !isTemporalTour(c) && !isHotel && sameDest) {
        return {
          ...c,
          finalScore: (c.finalScore ?? c.score) * 1.2,
          impressionBonusApplied: true,
        };
      }
      return c;
    });

    sortedFinal = [...boostedTop20, ...rest].sort((a, b) => {
      const scoreA = typeof a.finalScore === 'number' ? a.finalScore : 0;
      const scoreB = typeof b.finalScore === 'number' ? b.finalScore : 0;
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      return (a.page_id || 0) - (b.page_id || 0);
    });
  }

  return limitTemporalTours(sortedFinal, false);
}
