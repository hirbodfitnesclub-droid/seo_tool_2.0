/**
 * @file promptBuilder.ts
 * @description ساخت و قالب‌بندی پرامپت‌های ارسالی به هوش مصنوعی Gemini بر اساس اصول SEO
 */

import { type CandidateWithTags } from '../../core/linking/fill';

/**
 * ساخت پرامپت تخصصی لینک‌سازی برای بررسی تک‌صفحه‌ای با هوش مصنوعی
 */
export function buildSinglePagePrompt(
  sourcePage: { title: string; categories: string | object },
  candidates: CandidateWithTags[],
  temporalInfo?: { todayDateString?: string; isLiveMode: boolean }
): string {
  let sourceCategoriesObj: any = {};
  if (typeof sourcePage.categories === 'string') {
    try {
      sourceCategoriesObj = JSON.parse(sourcePage.categories);
    } catch {
      sourceCategoriesObj = {};
    }
  } else {
    sourceCategoriesObj = sourcePage.categories || {};
  }

  // انتخاب حداکثر ۳۰ کاندیدای برتر برای پرامپت جهت مدیریت بهینه کانتکست و تمرکز مدلی
  const topCandidates = candidates.slice(0, 30);

  return `
تو یک «معمار سئو و متخصص لینک‌سازی داخلی» فوق‌حرفه‌ای برای هلدینگ بزرگ گردشگری «نهال‌گشت» هستی. وظیفه تو طراحی و چیدمان پیوندهای داخلی بر اساس مدرن‌ترین استانداردهای معنایی، جریان کاربر (User Flow) و بهینه‌سازی موتورهای جستجو (SEO) است.

کاربر و هدف اساسی او در نهال‌گشت همیشه اولویت مطلق است.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 جریان فکری و درک عمیق نیت کاربر (Cognitive Process)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
قبل از انتخاب لینک‌ها، باید روند ذهنی کاربر را شبیه‌سازی کرده و بر این اساس مرتبط‌ترین موارد را برگزینی. کاندیداها قبلاً توسط موتورِ قانون‌محور «دیوار → حلقه → پُرسازی» فیلتر، اولویت‌بندی علمی و بر حسب حلقه‌های معنایی (از مرکز به بیرون) مرتب شده‌اند. کاندیداهای دارای حلقه‌های کوچکتر (مانند حلقه 0 و حلقه 1) ارتباط مستقیم‌تری با مبدأ دارند و کاندیداهای حلقه‌های بزرگتر بیش‌فروشی پله‌ای یا مکمل هستند.

توضیحات و دلایل سئویی تو باید بر اساس جهت و نوع رابطه پیوند (فیلد relation_tag و ring) تدوین گردد و توجیه‌کننده سفر کاربر بین دو لندینگ سورس و مقصد باشد.

⚠️ هشدار جدی: به هیچ‌وجه نباید در خروجی و دلایل خود از کلماتی مانند "سهمیه"، "Quota"، "فایل CSV"، "درخواست مدیر"، "محدودیت تعداد" یا موارد مشابه استفاده کنی. تمامی انتخاب‌ها باید کاملاً طبیعی، ارگانیک و با ادبیات حرفه‌ای معماری سئو توجیه شوند.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📄 صفحه اصلی (Source Page)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
عنوان: ${sourcePage.title}
اطلاعات طبقه‌بندی و تگ‌ها: ${JSON.stringify(sourceCategoriesObj, null, 2)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 ۳۰ کاندیدای برتر پیشنهادی (پیش‌فیلتر شده مبتنی بر ترتیب حلقه‌ها)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
توضیح: برای تک تک گزینه‌های زیر علاوه بر رتبه‌بندی حلقه‌ای، تگ‌های کامل صفحه را بررسی کن تا متقاعدکننده‌ترین‌ها را برگزینی:
${topCandidates.map((c: any, i) => {
  let tagsStr = 'فاقد تگ مشخص';
  if (c.categories) {
    tagsStr = typeof c.categories === 'string' ? c.categories : JSON.stringify(c.categories, null, 2);
  }
  const fScore = c.finalScore !== undefined ? c.finalScore : c.score;
  const ringName = c.ring !== undefined ? `حلقه ${c.ring}` : 'نامشخص';
  const relationTag = c.relation_tag || (c.matched_tags && c.matched_tags[0]) || 'GENERIC';
  const isOriginSilo = relationTag === 'ORIGIN_SILO' ? 'بله (سیلوی انحصاری مبدأ)' : 'خیر';
  const iWeight = c.impressionWeight !== undefined ? c.impressionWeight : 1;
  const ibApplied = c.impressionBonusApplied ? 'بله' : 'خیر';

  return `
${i + 1}. [ID: ${c.page_id}] ${c.title}
   📊 امتیاز کل: ${fScore}
   🎯 حلقه ارتباطی (شعاع معنایی): ${ringName}
   🔹 نوع رابطه با مبدا: ${relationTag}
   🏠 مطابقت با سیلوی مبدا (ORIGIN_SILO): ${isOriginSilo}
   📈 ضریب محبوبیت (Impression Weight): ${iWeight}
   ⭐️ اعمال بونوس ویژه ایمپرشن: ${ibApplied}
   🏷️ تگ‌های کامل صفحه کاندیدا: ${tagsStr}
`;
}).join('\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📤 فرمت خروجی (بسیار مهم: حتماً دقیقاً ۱۵ مورد ارائه‌شود)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
وظیفه ویژه تو در طراحی لینک: از ۳۰ کاندیدای بالا، **دقیقاً ۱۵ مورد** از مرتبط‌ترین و بهترین گزینه‌ها را بر اساس امتیاز و تطابق موضوعی انتخاب کن.
اگر تعداد کل کاندیداهای ورودی کمتر از ۱۵ مورد باشد، تمام موارد موجود را بازگردان، اما در غیر این صورت حتماً خروجی باید شامل **دقیقاً ۱۵ مورد** در لیست "selected_links" باشد. نه کمتر و نه بیشتر.

خروجی را **فقط** به صورت JSON خالص برگردان (بدون markdown، بدون توضیح اضافی یا کدهای پشت صحنه):

{
  "user_intent": "توضیح کوتاه: کاربر این صفحه چه می‌خواهد؟",
  "selected_links": [
    {
      "page_id": 42,
      "title": "عنوان صفحه",
      "reason": "دلیل منطقی و سئویی انتخاب این کاندیدا و چگونگی انطباق تگ‌های آن با صفحه منبع"
    }
    // ... ادامه دارد تا دقیقاً ۱۵ مورد تکمیل شود ...
  ]
}
`;
}

/**
 * ساخت پرامپت دسته‌ای برای کل صفحات یکبار در تحلیل کلی (Legacy)
 */
export function buildPrompt(pages: any[], candidatesMap: Map<number, any[]>, _maxLinks: number): string {
  let prompt = `
تو یک متخصص SEO حرفه‌ای هستی. وظیفه تو انتخاب بهترین لینک‌های داخلی برای صفحات یک سایت گردشگری (نهال‌گشت) است.

دستورالعمل:
1. برای هر صفحه منبع (source_page)، از بین کاندیداهای پیشنهادی، بهترین لینک‌ها را انتخاب کن.
2. معیار انتخاب: شباهت معنایی، ارتباط موضوعی و تکمیل‌کنندگی سفر کاربر.
3. برای هر لینک انتخاب شده، یک دلیل کوتاه و متقاعدکننده به فارسی بنویس.

خروجی نهایی را دقیقاً به صورت یک آرایه JSON خالص برگردان (بدون هیچ متن اضافی یا علامت \` \` \`):
[
  {
    "source_id": 1,
    "source_title": "...",
    "links": [
      { "page_id": 2, "title": "...", "reason": "..." }
    ]
  }
]

--- اطلاعات صفحات سایت ---
`;

  pages.forEach(p => {
    prompt += `ID: ${p.id} | Title: ${p.title} | Data: ${p.categories}\n`;
  });

  prompt += `\n--- کاندیداهای پیشنهادی برای هر صفحه (Top 20) ---\n`;
  
  candidatesMap.forEach((candidates, sourceId) => {
    const sourcePage = pages.find(p => p.id === sourceId);
    prompt += `Source: ${sourcePage?.title} (ID: ${sourceId})\n`;
    candidates.forEach(c => {
      prompt += `- Candidate ID: ${c.page_id} | Title: ${c.title} | Similarity Score: ${c.score} | Matched Tags: ${c.matched_tags?.join(',')}\n`;
    });
    prompt += `\n`;
  });

  return prompt;
}
