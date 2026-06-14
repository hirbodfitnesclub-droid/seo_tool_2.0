
### فایل ۳ — `tasks.md` (فقط تسک‌های همین پروسه)

```markdown
# tasks.md — نقشه راه بازنویسی هسته (دیوار → حلقه → پُرسازی)

> ترتیب اجباری و متوالی. هیچ دو تسکی که روی فایل مشترک R/W دارند موازی نمی‌شوند.
> مرجعِ کاملِ منطق و دیکشنری‌ها در هر تسک: `Docs/ARCHITECTURE.md` · قوانین: `Docs/PROJECT.md`.
> اصل: کدنویس بسیار ماهر ولی بدونِ زمینه است؛ هر تسک باید خودبسنده و بی‌ابهام باشد.
> راهبرد ریسک: تسک‌های ۱–۵ ماژول جدید را **ایزوله** می‌سازند (بدون لمسِ کدِ زنده)؛ تازه در تسک ۶ وصل می‌شود ⇒ بیلد تا تسک ۶ همیشه سبز می‌ماند.

---

## تسک ۱ — ماژول دیکشنری‌ها (دادهٔ خالص)
**خروجی:** فایل جدید `src/core/linking/dictionaries.ts` (پوشهٔ `src/core/linking/` ساخته شود).
**راهنمای فنی:** فقط `export const` و `type/interface`. اکسپورت‌ها طبق پیوست‌های ARCHITECTURE.md:
`REGIONAL_CLUSTERS` (پیوست ب) · `SUB_REGIONS`/منطقِ زیرمنطقه از `جهت_در_منطقه` (پیوست ج) · `CONTINENTS` + `CONTINENT_ALIAS{اوراسیا:آسیا}` + `DOMESTIC_COUNTRIES{ایران}` (پیوست د) · `POLARITY{price:{budget,premium}, star:{low:3,high:5}, duration:{shortMax:4,longMin:6}}` (پیوست ه) · `THEME_BUCKETS` + `NEAR_THEME_GROUPS` (پیوست و) · `SEASON_ORDER`/`MONTH_TO_SEASON`/`LUNAR_OCCASIONS`/نوروز→بهار (پیوست الف).
**محدودیت‌ها:** هیچ تابع/حلقه/محاسبه. هیچ import از React/Dexie. کامنت فارسی. مقادیر دقیقاً از ARCHITECTURE.md؛ چیزی توهم/اضافه نکن.
**Done:** بدون خطای TS کامپایل می‌شود؛ همهٔ ثابت‌ها اکسپورت شده‌اند؛ هیچ فایل دیگری لمس نشده.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/constants/categories.ts", "src/constants/temporalSeasons.ts", "src/constants/timeNeighbors.ts"]

---

## تسک ۲ — استخراج‌گر ویژگی صفحه
**خروجی:** فایل جدید `src/core/linking/attributes.ts`.
**راهنمای فنی:** تابع خالصِ `parsePage(page): PageFeatures` که `categories(JSON)` را پارس و این‌ها را استخراج کند: city/country/region/subRegion/origin/season/month/occasion/hotel/star/durationNights؛ مشتقات `pricePole|starPole|durPole` (از برچسب کلاسی + عنوان طبق `POLARITY`)، `themeBuckets:Set` (با نادیده‌گرفتنِ «تفریحیِ» عام)، `timeTrack:'solar'|'lunar'|null`، تابع `seasonOf()`، و پرچم‌های `isHubCity/isHubCountry/isContinentHub/isAggregate/isDomestic` و `intentAxis`. **نرمال‌سازی متن و null-safety** اینجا متمرکز شود.
**محدودیت‌ها:** توابع خالص و قطعی؛ بدون I/O؛ تشخیص هاب «ویژگی‌محور» (نه تطابق رشتهٔ عنوان). فقط همین فایل ساخته شود.
**Done:** برای یک `Page` نمونه، `PageFeatures` کامل و درست برمی‌گرداند؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/core/linking/dictionaries.ts", "src/db.ts", "src/constants/categories.ts"]

---

## تسک ۳ — لایهٔ دیوارها
**خروجی:** فایل جدید `src/core/linking/walls.ts`.
**راهنمای فنی:** `passesWalls(src: PageFeatures, tgt: PageFeatures): boolean` = AND شش تابعِ بولیِ کوچک: `selfOrAggregate`، `originQuarantine`، `geographic`، `polarity`، `temporal`، `themeClass` (طبق §۳.۲ ARCHITECTURE.md). هر دیوار فقط وقتی فعال شود که منبع به آن بُعد متعهد باشد.
**محدودیت‌ها:** فقط بولی؛ هیچ امتیاز/مرتب‌سازی. هیچ دیواری برای حجم نرم نشود. فقط همین فایل.
**Done:** تست‌های ذهنی سند (ارزان×لوکس=رد، مشهد×تبریز=رد، آسیا×اروپا=رد) درست‌اند؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/core/linking/attributes.ts", "src/core/linking/dictionaries.ts"]

---

## تسک ۴ — لایهٔ حلقه‌ها (نردبان شعاعی)
**خروجی:** فایل جدید `src/core/linking/rings.ts`.
**راهنمای فنی:** `assignRing(src, tgt): { ring:number; tag:string } | null` (فرض: tgt قبلاً از دیوارها رد شده). حلقه طبق جدول §۳.۳: R0/R1/R2/R3/R3.5/R4/R4.5 + برچسبِ رابطه. **نردبان تدریجی** (خوشه→زیرمنطقه→قاره→تمِ‌نزدیک) و **تمِ خاصِ سفت بدون fallback** رعایت شود.
**محدودیت‌ها:** تخصیص حلقه قطعی و تک‌مقدار؛ بدون مرتب‌سازیِ نهایی (در fill). پرشِ خوشه→قاره ممنوع. فقط همین فایل.
**Done:** برای تایلند/مالدیو، R4 فقط هم‌تمِ خاص می‌دهد (نه تاجیکستان/اربیل)؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/core/linking/attributes.ts", "src/core/linking/dictionaries.ts", "src/core/linking/walls.ts"]

---

## تسک ۵ — پُرسازی + موتور (قرارداد خروجی)
**خروجی:** فایل‌های جدید `src/core/linking/fill.ts` و `src/core/linking/engine.ts`.
**راهنمای فنی:** `fill.ts`: `selectCandidates(srcFeat, ringed[], weightOf): CandidateWithTags[]` — قانون نماینده (حذف ماهِ هم‌فصلِ دارای صفحهٔ فصل)، مرتب با (ring↑، وزن↓، شناسه)، سقف نرمِ حلقه۱ (~۱۶) و هر تگ (~۱۰)، توقف در ۲۰–۳۰، بدون پُرکردن از بیرونِ دیوار. `engine.ts`: `computeAllCandidates(pages, weights?): Map<number, CandidateWithTags[]>` و `findTopCandidates(...)` — برای هر منبع: parse → دیوار/حلقه روی همه → fill → نگاشت به `CandidateWithTags` (`score` مشتق از حلقه، `matched_tags=[tag]`, `ring`, `relation_tag`). وزن ایمپرشن از `quotaService`/`weightRepository`.
**محدودیت‌ها:** امضای `computeAllCandidates`/`CandidateWithTags` دقیقاً سازگار با مصرف‌کننده‌ها. هیچ فرمول شباهت/IDF. خروجی مرتبِ نهایی.
**Done:** برای صفحات نمونه، ۲۰–۳۰ کاندیدای مرتب و قابل‌توضیح می‌دهد؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/core/linking/rings.ts", "src/core/linking/walls.ts", "src/core/linking/attributes.ts", "src/services/quota/quotaService.ts", "src/repositories/weightRepository.ts", "src/db.ts"]

---

## تسک ۶ — اتصال ورکر و سرویس به موتور جدید
**خروجی:** ویرایش `src/workers/scoringWorker.ts` و `src/services/scoring/scoringService.ts`.
**راهنمای فنی:** در ورکر، `computeAllCandidates` از `../core/linking/engine` ایمپورت شود (به‌جای `core/scoring/scorer`)؛ مسیر `COMPUTE_ALL` فقط کاندیداها را برگرداند؛ پیام‌های IDF بی‌اثر/حذف. در `scoringService` ایمپورت تایپ از `engine` و حذف `computeIDFInWorker`؛ امضای `computeAllInWorker` بدون idf ساده شود.
**محدودیت‌ها:** فقط همین دو فایل. رفتارِ ناهمگامِ Worker و مدیریت خطا حفظ شود. ارجاعِ شکستهٔ idf را اینجا نشکن (در تسک ۷ پاک می‌شود).
**Done:** محاسبهٔ کاندیداها end-to-end با موتور جدید کار می‌کند؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/workers/scoringWorker.ts", "src/services/scoring/scoringService.ts", "src/core/linking/engine.ts"]

---

## تسک ۷ — پاک‌سازیِ منطق منسوخ (ریاضی/IDF/Temporal Boost)
**خروجی:** حذف فایل‌ها + ویرایش‌های پاک‌سازی.
**راهنمای فنی:** حذف `src/core/scoring/scorer.ts`، `src/core/scoring/idfCalculator.ts`، `src/utils/idfCalculator.ts`، `src/utils/titleSimilarity.ts`، `src/repositories/idfRepository.ts`. در `lensPipeline.ts` مرحلهٔ Temporal Boost حذف و فقط عبور/سهمیه بماند. در `db.ts` و `dataStore.ts` نوشتن/خواندنِ `idfCache` متوقف شود. هر importِ شکسته برطرف شود.
**محدودیت‌ها:** اسکیمای Dexie و نسخهٔ schema دست‌نخورده. این تسک بعد از تسک ۶ اجرا شود. فقط حذفِ امن؛ هیچ منطق جدیدی اضافه نشود.
**Done:** هیچ ارجاعی به scorer/IDF نمانده؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/services/pipeline/lensPipeline.ts", "src/services/temporal/temporalService.ts", "src/db.ts", "src/lib/dataStore.ts", "src/repositories/idfRepository.ts", "src/services/scoring/scoringService.ts"]

---

## تسک ۸ — هم‌سوسازی promptBuilder با ترتیبِ حلقه‌ای
**خروجی:** ویرایش `src/services/api/promptBuilder.ts`.
**راهنمای فنی:** چون موتور خروجیِ مرتبِ نهایی و ساختاری‌فیلترشده می‌دهد، قوانینِ متنیِ طولانیِ زمانی/مبدأ در پرامپت ساده شوند و به «ترتیب و برچسبِ حلقه» اعتماد شود؛ از `relation_tag`/`ring` برای توضیح هر کاندیدا استفاده شود؛ ارجاع به `origin_bonus` با `relation_tag==='ORIGIN_SILO'` جایگزین شود. سقف ۳۰ کاندیدا حفظ.
**محدودیت‌ها:** فقط همین فایل. ساختار خروجی JSON موردانتظار از Gemini تغییر نکند (سازگاری با `geminiSchema`/`resultRepository`).
**Done:** پرامپت ساده‌تر و مبتنی بر برچسب حلقه؛ خروجی Gemini با schema سازگار؛ بیلد سبز.
CONTEXT_FILES: ["Docs/ARCHITECTURE.md", "src/services/api/promptBuilder.ts", "src/services/api/geminiSchema.ts", "src/core/linking/engine.ts"]

---

## ترتیب و وابستگی
۱ → ۲ → ۳ → ۴ → ۵ → ۶ → ۷ → ۸ (کاملاً متوالی).
تسک‌های ۱–۵: ساختِ ماژولِ ایزولهٔ جدید · ۶: اتصال · ۷: پاک‌سازیِ منسوخ · ۸: تطبیق پرامپت.
هر تسک فقط پس از سبزشدنِ بیلد به تسک بعد می‌رود.