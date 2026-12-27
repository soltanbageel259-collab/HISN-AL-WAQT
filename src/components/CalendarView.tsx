import React, {useMemo, useState} from 'react';
import {Calendar as CalendarIcon, ChevronLeft, ChevronRight, Info} from 'lucide-react';
import type {AppSettings, IslamicEvent} from '../types';
import type {UILabels} from '../utils/i18n';
import {formatGregorianDate, formatHijriDate} from '../utils/prayerEngine';

interface CalendarViewProps {
  now: Date;
  settings: AppSettings;
  labels: UILabels;
  events: IslamicEvent[];
  isArabicLayout: boolean;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  now,
  settings,
  labels,
  events,
  isArabicLayout,
}) => {
  const [monthOffset, setMonthOffset] = useState(0);

  const viewDate = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, 15);
    return d;
  }, [now, monthOffset]);

  const todayHijri = formatHijriDate(now, settings.location.timezone, settings.language);
  const viewHijri = formatHijriDate(viewDate, settings.location.timezone, settings.language);
  const todayGregorian = formatGregorianDate(now, settings.location.timezone, settings.language);

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startWeekday = firstDay.getDay();

    const cells: {
      day: number | null;
      dateObj?: Date;
      hijriDay?: number;
      hijriMonth?: number;
      isToday?: boolean;
    }[] = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({day: null});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d, 12, 0, 0);
      const h = formatHijriDate(dateObj, settings.location.timezone, settings.language);
      const isToday =
        dateObj.getFullYear() === now.getFullYear() &&
        dateObj.getMonth() === now.getMonth() &&
        dateObj.getDate() === now.getDate();
      cells.push({
        day: d,
        dateObj,
        hijriDay: h.dayNumber,
        hijriMonth: h.monthNumber,
        isToday,
      });
    }
    return cells;
  }, [viewDate, now, settings.location.timezone, settings.language]);

  const weekdays =
    settings.language === 'ar'
      ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const gregorianMonthTitle = new Intl.DateTimeFormat(
    settings.language === 'ar' ? 'ar-EG' : 'en-US',
    {month: 'long', year: 'numeric'}
  ).format(viewDate);

  return (
    <div className="adaptive-page">
      {/* Today Header Summary */}
      <section className="rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/40 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#E5C364] flex items-center gap-2">
            <CalendarIcon className="w-4 h-4" />
            <span>{labels.navCalendar}</span>
          </div>
          <h2 className="font-quran text-3xl font-bold text-white">{todayHijri.full}</h2>
          <p className="text-sm text-[#FBF8F1]/80">{todayGregorian}</p>
        </div>

        <div className="rounded-xl bg-white/10 border border-[#D4AF37]/30 px-4 py-3 text-xs space-y-1 max-w-md">
          <div className="font-bold text-[#E5C364] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            <span>
              {settings.language === 'ar'
                ? 'تقويم أم القرى المعتمد'
                : 'Umm Al-Qura Calendar Convention'}
            </span>
          </div>
          <p className="text-[#FBF8F1]/80 leading-relaxed">
            {settings.language === 'ar'
              ? 'يعتمد العرض على تقويم أم القرى الفلكي، وقد يختلف إعلان بداية الشهر الهجري في بعض الدول تبعاً للرؤية الشرعية المحلية.'
              : 'Dates follow the Umm Al-Qura calendar calculation; official moon-sighting announcements may vary by country.'}
          </p>
        </div>
      </section>

      <div className="adaptive-calendar-layout">
        {/* Monthly Dual Calendar Grid */}
        <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              aria-label="Previous month"
              className="p-2 rounded-xl border border-[#D4AF37]/30 hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
            >
              {isArabicLayout ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            <div className="text-center">
              <div className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {viewHijri.monthName} {viewHijri.yearNumber} هـ
              </div>
              <div className="text-xs text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70">
                {gregorianMonthTitle}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMonthOffset((m) => m + 1)}
              aria-label="Next month"
              className="p-2 rounded-xl border border-[#D4AF37]/30 hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
            >
              {isArabicLayout ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekdays.map((day) => (
              <div
                key={day}
                className="py-2 text-xs font-bold text-[#0D3B2E]/70 dark:text-[#E5C364]"
              >
                {day}
              </div>
            ))}

            {calendarCells.map((cell, idx) =>
              cell.day === null ? (
                <div key={`empty-${idx}`} className="min-h-14 sm:min-h-16 2xl:min-h-20" />
              ) : (
                <div
                  key={`day-${cell.day}`}
                  className={`min-h-14 sm:min-h-16 2xl:min-h-20 rounded-xl border p-1.5 flex flex-col items-center justify-center transition-colors min-w-0 ${
                    cell.isToday
                      ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37] font-bold'
                      : 'bg-white/85 dark:bg-[#08241C] border-[#D4AF37]/20 text-[#0D3B2E] dark:text-[#FBF8F1]'
                  }`}
                >
                  <span className="font-clock text-sm sm:text-base leading-none">{cell.day}</span>
                  <span
                    className={`font-clock text-[11px] mt-1 ${
                      cell.isToday ? 'text-white/90' : 'text-[#B8862D] dark:text-[#E5C364]/80'
                    }`}
                  >
                    {cell.hijriDay}
                  </span>
                </div>
              )
            )}
          </div>
        </section>

        {/* Upcoming Islamic Occasions */}
        <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364]">
            {settings.language === 'ar' ? 'أهم المناسبات الإسلامية' : 'Islamic Occasions'}
          </h3>
          <div className="adaptive-grid-compact xl:grid-cols-1 xl:max-h-[calc(100dvh-16rem)] xl:overflow-y-auto xl:pe-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/20 p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                    {settings.language === 'ar' ? ev.titleAr : ev.titleEn}
                  </span>
                  <span className="font-clock text-xs text-[#B8862D] dark:text-[#E5C364]/85 shrink-0">
                    {ev.hijriDay}/{ev.hijriMonth} هـ
                  </span>
                </div>
                <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75 leading-relaxed">
                  {settings.language === 'ar' ? ev.descriptionAr : ev.descriptionEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
