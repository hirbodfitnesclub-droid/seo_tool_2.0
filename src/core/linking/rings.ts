/**
 * مسئولیت: محاسبه و انتساب حلقه‌های معنایی بر مبنای نردبان تدریجی توسعه شعاع (R0 تا R4.5)
 * بر اساس بخش ۳.۳ سند ARCHITECTURE.md
 */

import { PageFeatures, isFieldMatch } from './attributes';
import { REGIONAL_CLUSTERS, NEAR_THEME_GROUPS, SEASON_ORDER } from './dictionaries';

/**
 * کمکی برای پیدا کردن کلاستر منطقه‌ای یک کشور
 */
export function getRegionalCluster(country: string | null): string | null {
  if (!country) return null;
  const normCountry = country.trim().toLowerCase();
  for (const [cluster, countries] of Object.entries(REGIONAL_CLUSTERS)) {
    const found = countries.some(c => c.trim().toLowerCase() === normCountry);
    if (found) return cluster;
  }
  return null;
}

/**
 * بررسی هم‌تم بودن صلب بر مبنای سطل‌های ویژگی خاص
 * اگر صفحه منبع سطل خاص دارد، صفحه مقصد باید حداقل یک سطل مشترک داشته باشد.
 */
export function hasSharedSpecialTheme(src: PageFeatures, tgt: PageFeatures): boolean {
  if (src.themeBuckets.size === 0) return true; // منبع تم خاصی ندارد، لذا جفت‌سازی آزاد است
  for (const theme of src.themeBuckets) {
    if (tgt.themeBuckets.has(theme)) return true;
  }
  return false;
}

/**
 * بررسی هم‌سایگی تم‌ها بر مبنای گروه‌های نزدیک مجاز در R4.5
 */
export function hasNearTheme(src: PageFeatures, tgt: PageFeatures): boolean {
  for (const group of NEAR_THEME_GROUPS) {
    const srcHas = group.some(theme => src.themeBuckets.has(theme));
    const tgtHas = group.some(theme => tgt.themeBuckets.has(theme));
    if (srcHas && tgtHas) return true;
  }
  return false;
}

/**
 * انتساب حلقه به کاندیدایی که از پیش تمیز داده شده و از دیوارها عبور کرده است
 */
export function assignRing(src: PageFeatures, tgt: PageFeatures): { ring: number; tag: string } | null {
  // ۱. بررسی تطابق مقصد یکسان (همان شهر، یا در صورت نبودن شهر، همان کشور)
  const isSameDestination =
    (src.city !== null && tgt.city !== null && isFieldMatch(src.city, tgt.city)) ||
    (src.city === null && src.country !== null && tgt.country !== null && isFieldMatch(src.country, tgt.country));

  if (isSameDestination) {
    // --- حلقه R0: هاب خود مقصد + اسپوک دقیق محور ---
    
    // هاب شهر خود مقصد
    if (tgt.isHubCity && src.city !== null) {
      return { ring: 0, tag: 'HUB_CITY' };
    }
    // هاب کشور خود مقصد (زمانی که شهر منبع وجود ندارد)
    if (tgt.isHubCountry && src.city === null && src.country !== null) {
      return { ring: 0, tag: 'HUB_CITY' };
    }

    // اسپوک دقیق محور
    if (src.intentAxis === 'PRICE' && src.pricePole !== null && src.pricePole === tgt.pricePole) {
      return { ring: 0, tag: 'PRICE' };
    }
    if (src.intentAxis === 'MONTH' && src.month !== null && src.month === tgt.month) {
      return { ring: 0, tag: 'TIME' };
    }
    if (src.intentAxis === 'SEASON' && src.season !== null && src.season === tgt.season) {
      return { ring: 0, tag: 'TIME' };
    }
    if (src.intentAxis === 'ORIGIN' && src.origin !== null && isFieldMatch(src.origin, tgt.origin)) {
      return { ring: 0, tag: 'ORIGIN_SILO' };
    }
    if (src.intentAxis === 'OCCASION' && src.occasion !== null && isFieldMatch(src.occasion, tgt.occasion)) {
      return { ring: 0, tag: 'OCCASION' };
    }

    // --- مجاورِ طیفِ قیمت/ستاره در هم‌مقصد → R3 (سند بند ۳.۳: ±۱ بازهٔ قیمت/ستاره) ---
    // قطبِ مقابل را دیوار قطبیت قبلاً حذف کرده؛ اینجا فقط حالتِ «منبع قطب‌دار ↔ مقصد خنثی» (یک پله فاصله) می‌ماند.
    if (src.intentAxis === 'PRICE' && src.pricePole !== null && tgt.pricePole === null) {
      return { ring: 3, tag: 'PRICE' };
    }
    if ((src.intentAxis === 'HOTEL' || src.starPole !== null) && src.starPole !== null && tgt.starPole === null && tgt.star !== null) {
      return { ring: 3, tag: 'HOTEL' };
    }

    // --- حلقه R1: همان مقصد، ابعاد دیگر مجاز ---
    if (tgt.hotel !== null || tgt.starPole !== null) {
      return { ring: 1, tag: 'HOTEL' };
    }
    if (tgt.durPole !== null) {
      return { ring: 1, tag: 'DURATION' };
    }
    if (tgt.occasion !== null) {
      return { ring: 1, tag: 'OCCASION' };
    }
    if (tgt.month !== null || tgt.season !== null) {
      return { ring: 1, tag: 'TIME' };
    }
    if (tgt.origin !== null) {
      return { ring: 1, tag: 'ORIGIN_LT' };
    }
    return { ring: 1, tag: 'SELF' };
  }

  // ۲. بررسی خوشه‌های منطقه‌ای و قاره‌ای (مقصدهای متفاوت)
  
  // --- حلقه R2: TWIN (هم‌خوشه منطقه‌ای کیوریت‌شده، سطح هاب، تم خاص مشترک) ---
  const srcCluster = getRegionalCluster(src.country);
  const tgtCluster = getRegionalCluster(tgt.country);
  const isTwinCluster = srcCluster !== null && srcCluster === tgtCluster;

  if (isTwinCluster && (tgt.isHubCity || tgt.isHubCountry) && hasSharedSpecialTheme(src, tgt)) {
    return { ring: 2, tag: 'TWIN' };
  }

  // --- حلقه R3: مجاور طیف + هاب والد ---
  
  // هاب والد کشور (مثال: از پیج شهر استانبول به پیج کل کشور ترکیه)
  if (src.city !== null && tgt.country !== null && isFieldMatch(src.country, tgt.country) && tgt.isHubCountry) {
    return { ring: 3, tag: 'HUB_COUNTRY' };
  }
  // هاب والد داخلی برای شهرهای ایران
  if (src.isDomestic && tgt.country === 'ایران' && tgt.isHubCountry) {
    return { ring: 3, tag: 'HUB_COUNTRY' };
  }

  // مجاور طیف زمانی (فصل بعد در همان کشور)
  if (isFieldMatch(src.country, tgt.country) && src.season && tgt.season) {
    const srcIdx = SEASON_ORDER.indexOf(src.season);
    const tgtIdx = SEASON_ORDER.indexOf(tgt.season);
    if (srcIdx !== -1 && tgtIdx !== -1) {
      const nextSeasonIdx = (srcIdx + 1) % 4;
      if (tgtIdx === nextSeasonIdx) {
        return { ring: 3, tag: 'TIME' };
      }
    }
  }

  // --- حلقه R3.5: هم‌زیرمنطقه (همان جهت_در_منطقه)، کشور متفاوت، تم خاص مشترک ---
  const isSameSubRegion = src.subRegion !== null && isFieldMatch(src.subRegion, tgt.subRegion);
  const isDiffCountry = src.country !== null && tgt.country !== null && !isFieldMatch(src.country, tgt.country);

  if (isSameSubRegion && isDiffCountry && hasSharedSpecialTheme(src, tgt)) {
    return { ring: 3.5, tag: 'SUBREGION' };
  }

  // --- حلقه R4: هم‌قاره، تم خاص مشترک، سطح هاب ---
  const isSameContinent = src.region !== null && isFieldMatch(src.region, tgt.region);
  
  if (isSameContinent && isDiffCountry && (tgt.isHubCity || tgt.isHubCountry) && hasSharedSpecialTheme(src, tgt)) {
    return { ring: 4, tag: 'CROSSSELL' };
  }

  // --- حلقه R4.5: هم‌قاره + تم نزدیک (نه لزوماً یکسان) ---
  if (isSameContinent && isDiffCountry && hasNearTheme(src, tgt)) {
    return { ring: 4.5, tag: 'CROSSSELL_NEAR' };
  }

  // کاندیدا در هیچ‌یک از حلقه‌های شعاعی مجاز جای نگرفت
  return null;
}
