/**
 * مسئولیت: استخراج ویژگی‌های معنایی و ابعاد مختلف صفحه به صورت خالص و دقیق
 * بر اساس پیوست‌های آیین‌نامه‌ای سند ARCHITECTURE.md
 */

import { Page } from '../../db';
import { safeJsonParse } from '../../utils/safeJson';
import {
  POLARITY,
  THEME_BUCKETS,
  SEASON_ORDER,
  MONTH_TO_SEASON,
  LUNAR_OCCASIONS,
  DOMESTIC_COUNTRIES,
  CONTINENT_ALIAS
} from './dictionaries';

export interface PageFeatures {
  id: number;
  title: string;
  city: string | null;
  country: string | null;
  region: string | null;       // معادل قاره_یا_منطقه
  subRegion: string | null;    // معادل جهت_در_منطقه
  origin: string | null;       // معادل شهر_یا_استان_مبدا
  season: string | null;       // معادل فصل_برگزاری
  month: string | null;        // معادل ماه_تقویمی_برگزاری
  occasion: string | null;     // ادغام تعطیلات_خاص_تقویمی و رویداد_یا_مناسبت_خاص
  hotel: string | null;        // معادل نام_دقیق_هتل
  star: number | null;         // تعداد ستاره هتل
  durationNights: number | null;// مدت اقامت به شب

  // ابعاد مشتق شده
  pricePole: 'budget' | 'premium' | null;
  starPole: 'low' | 'high' | null;
  durPole: 'short' | 'long' | null;

  themeBuckets: Set<string>;   // سطل‌های تمِ خاص (بدون تفریحی)
  timeTrack: 'solar' | 'lunar' | null;

  // پرچم‌های ساختاری هاب و دسته‌بندی
  isHubCity: boolean;
  isHubCountry: boolean;
  isContinentHub: boolean;
  isAggregate: boolean;        // صفحه عام مانند «تور خارجی»
  isDomestic: boolean;         // آیا تور داخلی است؟

  intentAxis:
    | 'CONTINENT'
    | 'COMBO'
    | 'HUB'
    | 'PRICE'
    | 'ORIGIN'
    | 'MONTH'
    | 'SEASON'
    | 'HOTEL'
    | 'OCCASION'
    | 'GENERIC';
}

/**
 * نرمال‌سازی متن: ی/ک عربی فرار، نیم‌فاصله، اعداد به انگلیسی، trim و حروف کوچک
 */
export function normalizeText(text: string | null | undefined): string {
  if (!text) return '';
  let str = text.trim().toLowerCase();

  // تبدیل حروف عربی ک و ی به فارسی
  str = str.replace(/ي/g, 'ی').replace(/ك/g, 'ک');

  // نیم‌فاصله به فاصله معمولی
  str = str.replace(/\u200c/g, ' ');

  // یکدست‌سازی ارقام فارسی و عربی به انگلیسی
  const persianNumbers = [/۰/g, /۱/g, /۲/g, /۳/g, /۴/g, /۵/g, /۶/g, /۷/g, /۸/g, /۹/g];
  const arabicNumbers  = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
  for (let i = 0; i < 10; i++) {
    str = str.replace(persianNumbers[i], String(i)).replace(arabicNumbers[i], String(i));
  }

  // حذف فواصل تکراری
  str = str.replace(/\s+/g, ' ');

  return str.trim();
}

/**
 * پاکسازی یک مقدار متنی اختیاری و جلوگیری از ورود 'null' یا 'undefined' به ابعاد
 */
export function cleanString(val: any): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  if (s === '' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return null;
  return s;
}

/**
 * بررسی اینکه آیا فیلد متنی خاصی در هر دو صفحه با هم برابر و پر است (null-safe)
 */
export function isFieldMatch(val1: string | null, val2: string | null): boolean {
  if (!val1 || !val2) return false;
  const n1 = normalizeText(val1);
  const n2 = normalizeText(val2);
  if (n1 === '' || n2 === '' || n1 === 'null' || n2 === 'null') return false;
  return n1 === n2;
}

/**
 * استخراج ستاره هتل از فیلد عددی دیتابیس یا عنوان صفحه
 */
export function extractHotelStar(title: string, catStar: any): number | null {
  const t = normalizeText(title);
  const match = t.match(/(\d+)\s*ستاره/);
  if (match) {
    const num = parseInt(match[1]);
    if (num >= 1 && num <= 5) return num;
  }
  const cleanStar = cleanString(catStar);
  if (cleanStar) {
    const numMatch = cleanStar.match(/(\d+)/);
    if (numMatch) {
      const num = parseInt(numMatch[1]);
      if (num >= 1 && num <= 5) return num;
    }
  }
  return null;
}

/**
 * استخراج تعداد شب اقامت از عنوان صفحه (مثال: «۵ شب و ۶ روز»)
 */
export function extractDurationNights(title: string): number | null {
  const t = normalizeText(title);
  const match = t.match(/(\d+)\s*شب/);
  if (match) {
    return parseInt(match[1]);
  }
  return null;
}

/**
 * پارس کردن یک نمونه صفحه خام و استخراج ساختار ویژگی‌های کامل آن به صورت خالص
 */
export function parsePage(page: Page): PageFeatures {
  const pageId = page.id || 0;
  const title = page.title || '';
  const categories: Record<string, any> = typeof page.categories === 'string'
    ? safeJsonParse<Record<string, any>>(page.categories, {})
    : (page.categories || {});

  // ۱. طبقه‌بندی و پاکسازی فیلدهای پایه
  const city = cleanString(categories['شهر_یا_جزیره_مقصد']);
  const country = cleanString(categories['کشور_مقصد']);
  const rawRegion = cleanString(categories['قاره_یا_منطقه']);
  const region = rawRegion ? (CONTINENT_ALIAS[rawRegion] || rawRegion) : null;
  const subRegion = cleanString(categories['جهت_در_منطقه']);
  const origin = cleanString(categories['شهر_یا_استان_مبدا']);

  // استخراج ماه از دسته یا عنوان
  let month = cleanString(categories['ماه_تقویمی_برگزاری']);
  if (!month) {
    // تلاش برای استخراج ماه از عنوان
    const monthsOrder = [
      'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
      'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
    ];
    const normTitle = normalizeText(title);
    for (const m of monthsOrder) {
      if (normTitle.includes(normalizeText(m))) {
        month = m;
        break;
      }
    }
    // اگر در عنوان کلمه نوروز باشد، ماه را فروردین فرض کنیم
    if (!month && (normTitle.includes('نوروز') || normTitle.includes('نوروزی'))) {
      month = 'فروردین';
    }
  }

  // استخراج فصل
  let season = cleanString(categories['فصل_برگزاری']);
  if (month && MONTH_TO_SEASON[month]) {
    season = MONTH_TO_SEASON[month];
  } else if (!season) {
    const normTitle = normalizeText(title);
    for (const s of SEASON_ORDER) {
      if (normTitle.includes(normalizeText(s))) {
        season = s;
        break;
      }
    }
    if (!season && (normTitle.includes('نوروز') || normTitle.includes('نوروزی'))) {
      season = 'بهار';
    }
  }

  // استخراج مناسبت/رویداد
  const holiday = cleanString(categories['تعطیلات_خاص_تقویمی']);
  const event = cleanString(categories['رویداد_یا_مناسبت_خاص']);
  const occasion = holiday || event;

  // استخراج هتل و ستاره
  const hotel = cleanString(categories['نام_دقیق_هتل']);
  const star = extractHotelStar(title, categories['تعداد_ستاره_هتل']);
  const durationNights = extractDurationNights(title);

  // ۲. استخراج قطبیت‌ها
  const tourClass = cleanString(categories['برچسب_کلاسی_تور']);
  const normTitle = normalizeText(title);
  const normClass = normalizeText(tourClass || '');

  // قطبیت قیمت
  let pricePole: 'budget' | 'premium' | null = null;
  const isBudget = POLARITY.price.budget.some(kw =>
    normTitle.includes(normalizeText(kw)) || normClass.includes(normalizeText(kw))
  );
  const isPremium = POLARITY.price.premium.some(kw =>
    normTitle.includes(normalizeText(kw)) || normClass.includes(normalizeText(kw))
  );
  if (isBudget && !isPremium) pricePole = 'budget';
  else if (isPremium && !isBudget) pricePole = 'premium';

  // قطبیت ستاره هتل
  let starPole: 'low' | 'high' | null = null;
  if (star !== null) {
    if (star <= POLARITY.star.low) starPole = 'low';
    else if (star >= POLARITY.star.high) starPole = 'high';
  }

  // قطبیت مدت اقامت
  let durPole: 'short' | 'long' | null = null;
  if (durationNights !== null) {
    if (durationNights <= POLARITY.duration.shortMax) durPole = 'short';
    else if (durationNights >= POLARITY.duration.longMin) durPole = 'long';
  }

  // ۳. استخراج بخش تم‌ها (فقط تم‌های خاص صلب، نادیده‌گرفتن تفریحی)
  const themeBuckets = new Set<string>();
  const themeCategory = cleanString(categories['تم_یا_هدف_سفر']);
  const normTheme = normalizeText(themeCategory || '');
  for (const [bucketName, keywords] of Object.entries(THEME_BUCKETS)) {
    const isMatched = keywords.some(kw =>
      normTitle.includes(normalizeText(kw)) || normTheme.includes(normalizeText(kw))
    );
    if (isMatched) {
      themeBuckets.add(bucketName);
    }
  }

  // ۴. استخراج ترک زمانی
  let timeTrack: 'solar' | 'lunar' | null = null;
  const hasLunarKw = LUNAR_OCCASIONS.some(occ =>
    normTitle.includes(normalizeText(occ)) || (occasion && normalizeText(occasion).includes(normalizeText(occ)))
  );
  if (hasLunarKw) {
    timeTrack = 'lunar';
  } else if (month || season || normTitle.includes('نوروز') || normTitle.includes('بهار') || normTitle.includes('تابستان') || normTitle.includes('پاییز') || normTitle.includes('زمستان')) {
    timeTrack = 'solar';
  }

  // ۵. تعیین پرچم‌های کمکی
  // تعیین داخلی/خارجی بودن
  let isDomestic = false;
  if (country) {
    const normC = normalizeText(country);
    isDomestic = DOMESTIC_COUNTRIES.some(dc => normalizeText(dc) === normC);
  } else if (city) {
    // شهرهای شاخص ایران برای ایمنی بیشتر
    const domesticCities = ['تهران', 'مشهد', 'کیش', 'قشم', 'شیراز', 'اصفهان', 'تبریز', 'یزد', 'چابهار', 'کرمان', 'سرعین', 'رامسر'];
    const normCity = normalizeText(city);
    isDomestic = domesticCities.some(dc => normalizeText(dc) === normCity);
  } else if (normTitle.includes('داخلی') || normTitle.includes('ایران')) {
    isDomestic = true;
  }

  // ویژگی‌محور (بدون بررسی عنوان): صفحه هاب هابی است که ویژگی تخصصی ندارد
  const hasSpecializedDimension =
    month !== null ||
    season !== null ||
    durationNights !== null ||
    hotel !== null ||
    occasion !== null ||
    origin !== null ||
    pricePole !== null ||
    starPole !== null ||
    normTitle.includes('هوایی') ||
    normTitle.includes('قطار') ||
    normTitle.includes('اتوبوس') ||
    normTitle.includes('پرواز') ||
    normTitle.includes('کشتی') ||
    normTitle.includes('زمینی');

  // تشخیص صفحهٔ عام/تجمیعی — دو مسیر: (۱) عبارتِ عامِ پوششی، (۲) فقدانِ کاملِ لنگرِ مکانی و بُعد تخصصی
  const GENERIC_AGGREGATE_TITLES = [
    'تور', 'تورها',
    'تور مسافرتی', 'تورهای مسافرتی',
    'تور خارجی', 'تورهای خارجی', 'تور خارجه', 'تورهای خارجه',
    'تور داخلی', 'تورهای داخلی'
  ];
  const isGenericTitle = GENERIC_AGGREGATE_TITLES.some(g => normTitle === normalizeText(g));
  // لنگرِ مکانی = حداقل یکی از شهر/کشور/قاره پر باشد. صفحهٔ قاره (region پر) صفحهٔ عام نیست.
  const hasGeoAnchor = city !== null || country !== null || region !== null;
  const isStructurallyAggregate = !hasGeoAnchor && !hasSpecializedDimension;
  const isAggregate = isGenericTitle || isStructurallyAggregate;

  const isHub = !isAggregate && !hasSpecializedDimension && (city !== null || country !== null || region !== null);

  const isHubCity = isHub && city !== null;
  const isHubCountry = isHub && city === null && country !== null;
  const isContinentHub = isHub && city === null && country === null && region !== null;

  // ۶. تعیین محور نیت (اولین تطبیق برنده)
  let intentAxis: PageFeatures['intentAxis'] = 'GENERIC';
  const isCombo = normTitle.includes('ترکیبی') || normTitle.includes('ترکیب') || normTitle.includes('+');

  if (region !== null && country === null && city === null) {
    intentAxis = 'CONTINENT';
  } else if (isCombo) {
    intentAxis = 'COMBO';
  } else if (isHub) {
    intentAxis = 'HUB';
  } else if (pricePole !== null) {
    intentAxis = 'PRICE';
  } else if (origin !== null) {
    intentAxis = 'ORIGIN';
  } else if (month !== null) {
    intentAxis = 'MONTH';
  } else if (season !== null) {
    intentAxis = 'SEASON';
  } else if (hotel !== null || starPole !== null) {
    intentAxis = 'HOTEL';
  } else if (occasion !== null) {
    intentAxis = 'OCCASION';
  } else {
    intentAxis = 'GENERIC';
  }

  return {
    id: pageId,
    title,
    city,
    country,
    region,
    subRegion,
    origin,
    season,
    month,
    occasion,
    hotel,
    star,
    durationNights,
    pricePole,
    starPole,
    durPole,
    themeBuckets,
    timeTrack,
    isHubCity,
    isHubCountry,
    isContinentHub,
    isAggregate,
    isDomestic,
    intentAxis
  };
}
