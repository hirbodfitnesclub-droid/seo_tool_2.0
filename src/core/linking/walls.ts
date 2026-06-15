/**
 * مسئولیت: گیت‌وی عبور از دیوارهای سخت‌گیرانه (حذف مطلق)
 * بر اساس بخش ۳.۲ سند ARCHITECTURE.md
 */

import { PageFeatures, isFieldMatch } from './attributes';
import { SEASON_ORDER } from './dictionaries';

/**
 * دیوار ۱: خود/تجمیعی
 * پیشنهاد لینک به خود صفحه یا به صفحات عام و تجمیعی (مانند تور خارجی) ممنوع است.
 */
export function selfOrAggregateWall(src: PageFeatures, tgt: PageFeatures): boolean {
  if (src.id === tgt.id && src.id !== 0) return false;
  if (isFieldMatch(src.title, tgt.title)) return false;
  
  // لینک دادن به صفحات عام/تجمیعی سودی ندارد و حذف می‌شود
  if (tgt.isAggregate) return false;

  return true;
}

/**
 * دیوار ۲: قرنطینه مبدا
 * اگر استان/شهر مبدا در صفحه مبدا مشخص است، صفحه مقصد نیز باید دقیقاً جفتِ همان مبدا یا مبدا خالی (بدون قید مبدا) باشد.
 */
export function originQuarantineWall(src: PageFeatures, tgt: PageFeatures): boolean {
  if (src.origin) {
    if (tgt.origin && !isFieldMatch(src.origin, tgt.origin)) {
      return false; // تداخل مبدا = حذف مطلق
    }
  }
  return true;
}

/**
 * دیوار ۳: مرزهای جغرافیایی
 * تضاد داخلی↔خارجی و یا قاره متفاوت ممنوع است.
 */
export function geographicWall(src: PageFeatures, tgt: PageFeatures): boolean {
  // تضاد داخلی / خارجی ممنوع
  if (src.isDomestic !== tgt.isDomestic) return false;

  // برای صفحات خارجی، تضاد قاره متفاوت ممنوع
  if (!src.isDomestic && !tgt.isDomestic) {
    if (src.region && tgt.region && !isFieldMatch(src.region, tgt.region)) {
      return false; // نشت قاره‌ای ممنوع
    }
  }

  return true;
}

/**
 * دیوار ۴: تضاد قطبیتی (دیکشنری تضاد هاردکد)
 * تضاد در قیمت (بودجه↔پریمیوم)، ستاره هتل (۳↔۵) یا مدت اقامت (کوتاه↔بلند) ممنوع است.
 */
export function polarityWall(src: PageFeatures, tgt: PageFeatures): boolean {
  // تضاد قیمت
  if (src.pricePole && tgt.pricePole && src.pricePole !== tgt.pricePole) return false;

  // تضاد ستاره هتل (کم ستاره ۳ یا کمتر با ۵ ستاره یا بیشتر)
  if (src.starPole && tgt.starPole && src.starPole !== tgt.starPole) return false;

  // تضاد مدت اقامت
  if (src.durPole && tgt.durPole && src.durPole !== tgt.durPole) return false;

  return true;
}

/**
 * دیوار ۵: سازگاری زمانی
 * در صورت تلاقی زمانی خورشیدی/قمری یا فصول مجاور خورشیدی بررسی انجام می‌شود.
 */
export function temporalWall(src: PageFeatures, tgt: PageFeatures): boolean {
  // تضاد در ترک زمانی (مثلا خورشیدی با رویداد زیارتی قمری مخلوط نشود)
  if (src.timeTrack && tgt.timeTrack && src.timeTrack !== tgt.timeTrack) return false;

  // در مسیر خورشیدی: مدلِ فصلی وابسته به «هم‌مقصد بودن» است.
  //  • هم‌مقصد (همان شهر/کشور): هم‌فصل + فصلِ بعد مجاز (تداومِ زمانیِ همان مقصد، مثل قشم مهر → قشم دی).
  //  • بین‌مقصدی (شهر/کشورِ متفاوت): فقط هم‌فصل مجاز؛ فصلِ بعدِ یک شهرِ دیگر = ناهماهنگیِ زمانی
  //    (مثل کوش‌آداسیِ تابستان → وانِ پاییز) و حذف می‌شود.
  if (src.timeTrack === 'solar' && src.season && tgt.season) {
    const srcIdx = SEASON_ORDER.indexOf(src.season);
    const tgtIdx = SEASON_ORDER.indexOf(tgt.season);
    if (srcIdx !== -1 && tgtIdx !== -1) {
      const sameDest =
        (src.city !== null && tgt.city !== null && isFieldMatch(src.city, tgt.city)) ||
        (src.city === null && tgt.city === null && src.country !== null && tgt.country !== null && isFieldMatch(src.country, tgt.country));
      const allowedNextIdx = (srcIdx + 1) % 4; // فصل بعد به صورت چرخه‌ای
      if (sameDest) {
        if (tgtIdx !== srcIdx && tgtIdx !== allowedNextIdx) {
          return false; // هم‌مقصد: فصلِ گذشته/مقابل ممنوع
        }
      } else {
        if (tgtIdx !== srcIdx) {
          return false; // بین‌مقصدی: فقط هم‌فصل مجاز
        }
      }
    }
  }

  return true;
}

/**
 * دیوار ۶: تم بنیادی (زیارتی در برابر بقیه)
 * برای لینک‌های بین‌مقصدی (مقصدهای متفاوت)، زیارتی↔غیرزیارتی حذف می‌شود.
 */
export function themeClassWall(src: PageFeatures, tgt: PageFeatures): boolean {
  const isCrossDestination =
    (src.city !== null && tgt.city !== null && !isFieldMatch(src.city, tgt.city)) ||
    (src.country !== null && tgt.country !== null && !isFieldMatch(src.country, tgt.country));

  if (isCrossDestination) {
    const isSrcReligious = src.themeBuckets.has('religious');
    const isTgtReligious = tgt.themeBuckets.has('religious');
    if (isSrcReligious !== isTgtReligious) {
      return false; // مخلوط کردن سفر زیارتی با غیرمذهبی در مقاصد دورافتاده ممنوع
    }
  }

  return true;
}

/**
 * دروازه جامع بررسی دیوارها (برگشت True در صورت عبور موفقیت‌آمیز از تمامی دیوارها)
 */
export function passesWalls(src: PageFeatures, tgt: PageFeatures): boolean {
  return (
    selfOrAggregateWall(src, tgt) &&
    originQuarantineWall(src, tgt) &&
    geographicWall(src, tgt) &&
    polarityWall(src, tgt) &&
    temporalWall(src, tgt) &&
    themeClassWall(src, tgt)
  );
}
