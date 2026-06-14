import { JalaliDate } from './jalaliCalendar';

/**
 * @file temporalService.ts
 * @description ساختارهای کلیدی ماژول زمانی پروژه
 */

export interface TemporalEvent {
  id: string;               // شناسه منحصربه‌فرد مناسبت
  name: string;             // نام مناسبت یا رویداد
  startDate: JalaliDate;    // تاریخ شروع مناسبت در تقویم شمسی
  endDate: JalaliDate;      // تاریخ پایان مناسبت در تقویم شمسی
  keywords: string[];       // کلمات کلیدی مرتب‌شده به‌صورت حروف کوچک و بدون فضای اضافی
  source: 'csv' | 'builtin'; // منبع تعریف رویداد
}
