import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BellRing,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ListMusic,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {AppSettings, DhikrCategory, DhikrItem, NameOfAllah} from '../types';
import type {UILabels} from '../utils/i18n';
import {extractHisnChapters} from '../utils/islamicDatasets';
import {prefetchAudioUrls} from '../utils/adhkarAudioEngine';

let cachedNamesOfAllah: NameOfAllah[] | null = null;

interface AdhkarViewProps {
  adhkar: DhikrItem[];
  favoriteIds: string[];
  settings: AppSettings;
  labels: UILabels;
  activeSequentialDhikrId?: string;
  isSequentialPlaying?: boolean;
  sequentialPosition?: {index: number; total: number} | null;
  onToggleFavorite: (id: string) => void;
  onPlayDhikr: (item: DhikrItem) => void;
  onStartSequentialAdhkar: (items: DhikrItem[], startIndex?: number) => void;
  onStepSequential: (delta: 1 | -1) => void;
  onStopSequential: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddUserDhikr: (item: Omit<DhikrItem, 'id'> & {enableReminder?: boolean}) => void;
  onDeleteUserDhikr: (id: string) => void;
  onToggleDhikrReminder: (id: string) => void;
  onPlayReminderNow: () => void;
  isMobile?: boolean;
}

export const AdhkarView: React.FC<AdhkarViewProps> = ({
  adhkar,
  favoriteIds,
  settings,
  labels,
  activeSequentialDhikrId,
  isSequentialPlaying,
  sequentialPosition,
  onToggleFavorite,
  onPlayDhikr,
  onStartSequentialAdhkar,
  onStepSequential,
  onStopSequential,
  onUpdateSettings,
  onAddUserDhikr,
  onDeleteUserDhikr,
  onToggleDhikrReminder,
  onPlayReminderNow,
  isMobile = false,
}) => {
  const [viewMode, setViewMode] = useState<'adhkar' | 'names'>('adhkar');
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | 'favorites' | 'reminders' | DhikrCategory
  >('all');
  const [selectedChapterId, setSelectedChapterId] = useState<number | 'all'>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [showAddForm, setShowAddForm] = useState(false);

  // 99 Names of Allah state
  const [namesList, setNamesList] = useState<NameOfAllah[]>(() => cachedNamesOfAllah || []);
  const [namesQuery, setNamesQuery] = useState('');
  const [expandedNameId, setExpandedNameId] = useState<number | null>(null);

  const [newArabic, setNewArabic] = useState('');
  const [newSource, setNewSource] = useState('');
  const [newTranslationEn, setNewTranslationEn] = useState('');
  const [newCategory, setNewCategory] = useState<DhikrCategory>('general_dua');
  const [newEnableReminder, setNewEnableReminder] = useState(true);

  useEffect(() => {
    if (cachedNamesOfAllah) return;
    let mounted = true;
    fetch('/data/names-of-allah.json')
      .then((res) => res.json())
      .then((data: NameOfAllah[]) => {
        if (Array.isArray(data)) {
          cachedNamesOfAllah = data;
          if (mounted) setNamesList(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const reminderIds = settings.reminderDhikrIds || [];

  const hisnChapters = useMemo(() => extractHisnChapters(adhkar), [adhkar]);

  const categories: {
    id: 'all' | 'favorites' | 'reminders' | DhikrCategory;
    labelAr: string;
    labelEn: string;
  }[] = [
    {id: 'all', labelAr: 'الكل', labelEn: 'All'},
    {id: 'favorites', labelAr: 'المفضلة', labelEn: 'Favorites'},
    {id: 'reminders', labelAr: 'تذكيراتي الصوتية', labelEn: 'Voice Reminders'},
    {id: 'morning', labelAr: 'أذكار الصباح', labelEn: 'Morning'},
    {id: 'evening', labelAr: 'أذكار المساء', labelEn: 'Evening'},
    {id: 'sleep', labelAr: 'أذكار النوم', labelEn: 'Sleeping'},
    {id: 'waking', labelAr: 'أذكار الاستيقاظ', labelEn: 'Waking'},
    {id: 'post_prayer', labelAr: 'أذكار الصلاة', labelEn: 'Prayer & Post-Prayer'},
    {id: 'quranic_dua', labelAr: 'أدعية قرآنية', labelEn: 'Quranic Duas'},
    {id: 'general_dua', labelAr: 'أذكار منوعة', labelEn: 'Daily Duas'},
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adhkar
      .filter((item) => item.reviewed)
      .filter((item) => {
        if (selectedChapterId !== 'all') {
          return item.chapterId === selectedChapterId;
        }
        if (selectedCategory === 'favorites') return favoriteIds.includes(item.id);
        if (selectedCategory === 'reminders') return reminderIds.includes(item.id);
        if (selectedCategory !== 'all') return item.category === selectedCategory;
        return true;
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.arabic.includes(q) ||
          item.translationEn.toLowerCase().includes(q) ||
          item.source.toLowerCase().includes(q) ||
          (item.chapterTitleAr ? item.chapterTitleAr.includes(q) : false)
        );
      });
  }, [adhkar, selectedChapterId, selectedCategory, favoriteIds, reminderIds, query]);

  const displayedAdhkar = useMemo(() => {
    const isUnfilteredAll =
      selectedCategory === 'all' && selectedChapterId === 'all' && !query.trim();
    return isUnfilteredAll ? filtered.slice(0, visibleLimit) : filtered;
  }, [filtered, selectedCategory, selectedChapterId, query, visibleLimit]);

  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!activeSequentialDhikrId) return;
    const el = cardRefs.current[activeSequentialDhikrId];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    }
  }, [activeSequentialDhikrId]);

  const audioPlayableFiltered = useMemo(
    () => filtered.filter((d) => Boolean(d.audioUrl)),
    [filtered]
  );

  // Silently warm cache for the first 3 playable Adhkar when entering/filtering so first tap starts fast
  useEffect(() => {
    if (viewMode !== 'adhkar') return;
    const urls = audioPlayableFiltered
      .slice(0, 3)
      .map((item) => item.audioUrl)
      .filter((u): u is string => Boolean(u));
    if (urls.length > 0) {
      prefetchAudioUrls(urls);
    }
  }, [viewMode, audioPlayableFiltered]);

  const activeSequentialItem = useMemo(
    () =>
      activeSequentialDhikrId
        ? adhkar.find((d) => d.id === activeSequentialDhikrId) || null
        : null,
    [adhkar, activeSequentialDhikrId]
  );

  const filteredNames = useMemo(() => {
    const q = namesQuery.trim();
    if (!q) return namesList;
    return namesList.filter(
      (n) =>
        n.name.includes(q) ||
        n.nameArabic.includes(q) ||
        n.meaning.includes(q) ||
        String(n.id) === q
    );
  }, [namesList, namesQuery]);

  const handleCreateCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArabic.trim()) return;
    onAddUserDhikr({
      category: newCategory,
      arabic: newArabic.trim(),
      translationEn: newTranslationEn.trim() || 'Personal remembrance & supplication.',
      source: newSource.trim() || (settings.language === 'ar' ? 'ذكر مضاف شخصياً' : 'Personal Dhikr'),
      authenticity: settings.language === 'ar' ? 'مضاف من المستخدم' : 'User Added',
      reviewed: true,
      enableReminder: newEnableReminder,
    });
    setNewArabic('');
    setNewSource('');
    setNewTranslationEn('');
    setShowAddForm(false);
  };

  return (
    <div className="adaptive-page">
      <div
        className={`rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 space-y-4 ${
          isMobile ? 'p-3.5' : 'p-4 sm:p-5'
        }`}
      >
        {/* Top Header + Adhkar / 99 Names Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {viewMode === 'adhkar'
                ? `${labels.navAdhkar} (${adhkar.filter((d) => d.reviewed).length})`
                : settings.language === 'ar'
                ? `أسماء الله الحسنى (${namesList.length})`
                : `99 Names of Allah (${namesList.length})`}
            </h2>
            <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80">
              {viewMode === 'adhkar'
                ? settings.language === 'ar'
                  ? `حصن المسلم كاملاً (${hisnChapters.length} باباً) بالصوت النديّ الموثق · مفعّل للتذكير: ${reminderIds.length}`
                  : `Complete Hisn al-Muslim (${hisnChapters.length} chapters) with verified audio recitation · Reminders: ${reminderIds.length}`
                : settings.language === 'ar'
                ? 'شرح أسماء الله الحسنى للشيخ سعيد بن وهف القحطاني رحمه الله'
                : '99 Names of Allah with verified meanings & explanation'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch between Adhkar Library and 99 Names of Allah */}
            <div className="flex items-center gap-1 p-1 bg-[#EFE7D4] dark:bg-[#08241C] rounded-xl border border-[#D4AF37]/25">
              <button
                type="button"
                onClick={() => setViewMode('adhkar')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'adhkar'
                    ? 'bg-[#0D3B2E] text-[#E5C364]'
                    : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {settings.language === 'ar' ? 'الأذكار والأدعية' : 'Hisn Adhkar'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('names')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'names'
                    ? 'bg-[#0D3B2E] text-[#E5C364]'
                    : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {settings.language === 'ar' ? 'أسماء الله الحسنى (99)' : '99 Names of Allah'}
                </span>
              </button>
            </div>

            {viewMode === 'adhkar' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    isSequentialPlaying
                      ? onStopSequential()
                      : onStartSequentialAdhkar(audioPlayableFiltered, 0)
                  }
                  disabled={audioPlayableFiltered.length === 0}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    isSequentialPlaying
                      ? 'bg-[#D4AF37] text-[#0D3B2E]'
                      : 'bg-[#134E3D] text-[#E5C364] hover:bg-[#19634D]'
                  }`}
                >
                  {isSequentialPlaying ? (
                    <Square className="w-3.5 h-3.5" />
                  ) : (
                    <ListMusic className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isSequentialPlaying
                      ? settings.language === 'ar'
                        ? 'إيقاف القراءة المتواصلة'
                        : 'Stop Continuous'
                      : settings.language === 'ar'
                      ? 'قراءة الأذكار بالدور (متواصل)'
                      : 'Play All in Order'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onPlayReminderNow}
                  className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/45 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>
                    {settings.language === 'ar'
                      ? 'تشغيل تذكير الأذكار المختارة'
                      : 'Speak Reminders'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="px-3.5 py-2 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>
                    {settings.language === 'ar' ? '+ إضافة ذكر جديد' : '+ Add New Dhikr'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({adhkarFontSize: Math.max(18, settings.adhkarFontSize - 2)})
              }
              aria-label="Decrease Adhkar font size"
              className="p-2 rounded-xl border border-[#D4AF37]/35 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({adhkarFontSize: Math.min(34, settings.adhkarFontSize + 2)})
              }
              aria-label="Increase Adhkar font size"
              className="p-2 rounded-xl border border-[#D4AF37]/35 text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Add Custom Unlimited Adhkar Form */}
        {viewMode === 'adhkar' && showAddForm && (
          <form
            onSubmit={handleCreateCustomDhikr}
            className="rounded-xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/40 p-4 space-y-3"
          >
            <div className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {settings.language === 'ar'
                ? 'إضافة ذكر أو دعاء مخصص إلى مكتبتك'
                : 'Add Custom Dhikr / Supplication to Your Library'}
            </div>
            <textarea
              value={newArabic}
              onChange={(e) => setNewArabic(e.target.value)}
              rows={2}
              required
              placeholder={
                settings.language === 'ar'
                  ? 'اكتب نص الذكر بالعربية بالتشكيل إن أمكن...'
                  : 'Enter Arabic Dhikr text...'
              }
              className="w-full bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl p-3 text-sm font-adhkar text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <select
                aria-label="Custom Dhikr category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as DhikrCategory)}
                className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-xs font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] cursor-pointer"
              >
                <option value="morning" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار الصباح / Morning</option>
                <option value="evening" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار المساء / Evening</option>
                <option value="sleep" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار النوم / Sleeping</option>
                <option value="waking" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار الاستيقاظ / Waking</option>
                <option value="post_prayer" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار بعد الصلاة / Post-Prayer</option>
                <option value="quranic_dua" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أدعية قرآنية / Quranic Duas</option>
                <option value="general_dua" className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]">أذكار منوعة / Daily Duas</option>
              </select>

              <input
                type="text"
                value={newSource}
                onChange={(e) => setNewSource(e.target.value)}
                placeholder={
                  settings.language === 'ar'
                    ? 'المرجع أو ملاحظة (اختياري)'
                    : 'Source / Note (optional)'
                }
                className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-xs text-[#0D3B2E] dark:text-[#FBF8F1]"
              />

              <input
                type="text"
                value={newTranslationEn}
                onChange={(e) => setNewTranslationEn(e.target.value)}
                placeholder={
                  settings.language === 'ar'
                    ? 'الترجمة الإنجليزية (اختياري)'
                    : 'English translation (optional)'
                }
                className="bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 rounded-xl px-3 py-2 text-xs text-[#0D3B2E] dark:text-[#FBF8F1]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newEnableReminder}
                  onChange={(e) => setNewEnableReminder(e.target.checked)}
                  className="w-4 h-4 accent-[#0D3B2E]"
                />
                <span>
                  {settings.language === 'ar'
                    ? 'تفعيل التذكير الصوتي لهذا الذكر تلقائياً'
                    : 'Enable automatic spoken reminder for this Dhikr'}
                </span>
              </label>

              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#D4AF37] text-[#0D3B2E] hover:bg-[#e5c364] text-xs font-bold cursor-pointer"
              >
                {settings.language === 'ar' ? 'حفظ الذكر' : 'Save Dhikr'}
              </button>
            </div>
          </form>
        )}

        {viewMode === 'adhkar' ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
              <div className="relative lg:col-span-7">
                <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60 absolute top-3 start-3" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={labels.searchPlaceholder}
                  className="w-full bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2.5 text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>

              <div className="lg:col-span-5">
                <select
                  aria-label="Filter by Hisn al-Muslim chapter"
                  value={selectedChapterId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedChapterId(val === 'all' ? 'all' : Number(val));
                  }}
                  className="w-full bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37] cursor-pointer"
                >
                  <option
                    value="all"
                    className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]"
                  >
                    {settings.language === 'ar'
                      ? `تصفية حسب أبواب حصن المسلم (${hisnChapters.length} باباً)`
                      : `Filter by Hisn Chapter (${hisnChapters.length} chapters)`}
                  </option>
                  {hisnChapters.map((ch) => (
                    <option
                      key={ch.chapterId}
                      value={ch.chapterId}
                      className="bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#FBF8F1]"
                    >
                      {ch.chapterId}. {ch.titleAr} ({ch.count})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className={
                isMobile
                  ? 'flex flex-nowrap overflow-x-auto gap-1.5 pb-1 -mx-0.5 px-0.5 no-scrollbar'
                  : 'flex flex-wrap gap-1.5'
              }
            >
              {categories.map((cat) => {
                const active = selectedChapterId === 'all' && selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedChapterId('all');
                      setSelectedCategory(cat.id);
                    }}
                    className={`rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isMobile ? 'px-3.5 py-2.5 min-h-[40px]' : 'px-3.5 py-2'
                    } ${
                      active
                        ? 'bg-[#0D3B2E] text-[#E5C364]'
                        : 'bg-white dark:bg-[#08241C] border border-[#D4AF37]/25 text-[#0D3B2E] dark:text-[#FBF8F1] hover:border-[#D4AF37]'
                    }`}
                  >
                    {settings.language === 'ar' ? cat.labelAr : cat.labelEn}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="relative">
            <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60 absolute top-3 start-3" />
            <input
              type="search"
              value={namesQuery}
              onChange={(e) => setNamesQuery(e.target.value)}
              placeholder={
                settings.language === 'ar'
                  ? 'ابحث في أسماء الله الحسنى أو معانيها...'
                  : 'Search the 99 Names of Allah...'
              }
              className="w-full bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-xl ps-9 pe-3 py-2.5 text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
          </div>
        )}
      </div>

      {/* Active Sequential Continuous Queue Bar */}
      {viewMode === 'adhkar' && activeSequentialItem && sequentialPosition && (
        <div
          className={`rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/50 flex flex-wrap items-center justify-between gap-2.5 shadow-md ${
            isMobile ? 'p-3' : 'p-4 gap-3'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="px-2.5 py-1 rounded-xl bg-[#D4AF37] text-[#0D3B2E] text-xs font-bold font-clock shrink-0">
              {sequentialPosition.index + 1} / {sequentialPosition.total}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#E5C364] truncate">
                {settings.language === 'ar'
                  ? isMobile
                    ? 'قراءة متواصلة بالدور'
                    : 'قراءة الأذكار متواصلة بالدور (ينتقل تلقائياً للذكر التالي)'
                  : 'Continuous Sequential Adhkar Recitation'}
              </div>
              <div className="text-xs text-white/85 truncate">{activeSequentialItem.arabic}</div>
            </div>
          </div>

          <div className={`flex items-center gap-1.5 shrink-0 ${isMobile ? 'w-full justify-between' : 'gap-2'}`}>
            <button
              type="button"
              onClick={() => onStepSequential(-1)}
              className={`rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center justify-center gap-1 cursor-pointer ${
                isMobile ? 'flex-1 min-h-[42px] px-2.5' : 'px-3 py-1.5'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? 'السابق' : 'Prev'}</span>
            </button>
            <button
              type="button"
              onClick={() => onStepSequential(1)}
              className={`rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#E5C364] flex items-center justify-center gap-1 cursor-pointer ${
                isMobile ? 'flex-1 min-h-[42px] px-2.5' : 'px-3 py-1.5'
              }`}
            >
              <span>{settings.language === 'ar' ? 'التالي' : 'Next'}</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onStopSequential}
              className={`rounded-lg bg-rose-600/85 hover:bg-rose-600 text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer ${
                isMobile ? 'flex-1 min-h-[42px] px-2.5' : 'px-3 py-1.5'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>{settings.language === 'ar' ? 'إيقاف' : 'Stop'}</span>
            </button>
          </div>
        </div>
      )}

      {viewMode === 'adhkar' ? (
        filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/25 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0D3B2E] dark:text-[#FBF8F1]">
              {settings.language === 'ar'
                ? 'لا توجد أذكار مطابقة لبحثك حالياً.'
                : 'No matching Adhkar found.'}
            </p>
          </div>
        ) : (
          <>
            <div className="adaptive-grid-adhkar">
              {displayedAdhkar.map((item) => {
                const isFav = favoriteIds.includes(item.id);
                const isReminderActive = reminderIds.includes(item.id);
                const isUserAdded = item.id.startsWith('user-dhikr-');
                const isActiveInQueue = activeSequentialDhikrId === item.id;
                const playableIdx = audioPlayableFiltered.findIndex((p) => p.id === item.id);

                return (
                  <article
                    key={item.id}
                    ref={(el) => {
                      cardRefs.current[item.id] = el;
                    }}
                    className={`rounded-2xl flex flex-col justify-between shadow-sm transition-all min-w-0 ${
                      isMobile ? 'p-3.5 gap-3' : 'p-5 gap-4'
                    } ${
                      isActiveInQueue
                        ? 'bg-[#F2E9D2] dark:bg-[#144B3B] border-2 border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                        : 'bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 text-xs text-[#0D3B2E]/75 dark:text-[#E5C364]/90">
                        <span className="leading-relaxed">
                          {item.source} · {item.authenticity}
                          {item.repeatHint ? ` · ${item.repeatHint}` : ''}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {isUserAdded && (
                            <button
                              type="button"
                              onClick={() => onDeleteUserDhikr(item.id)}
                              aria-label={`Delete ${item.id}`}
                              className={`rounded-lg hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 cursor-pointer flex items-center justify-center ${
                                isMobile ? 'min-w-[42px] min-h-[42px] p-2' : 'p-2'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(item.id)}
                            aria-label={`Favorite ${item.id}`}
                            className={`rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer flex items-center justify-center ${
                              isMobile ? 'min-w-[42px] min-h-[42px] p-2' : 'p-2'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                isFav
                                  ? 'fill-[#D4AF37] text-[#D4AF37]'
                                  : 'text-[#0D3B2E]/50 dark:text-[#FBF8F1]/60'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <p
                        dir="rtl"
                        style={{fontSize: `${settings.adhkarFontSize}px`}}
                        className={`font-adhkar text-[#0D3B2E] dark:text-[#FBF8F1] ${
                          isMobile ? 'leading-[2.05]' : 'leading-[1.95]'
                        }`}
                      >
                        {item.arabic}
                      </p>

                      {settings.language !== 'ar' && (
                        <p
                          dir="ltr"
                          className="text-sm text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85 leading-relaxed"
                        >
                          {item.translations?.[settings.language] || item.translationEn}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/15 pt-3">
                      <button
                        type="button"
                        onClick={() => onToggleDhikrReminder(item.id)}
                        aria-pressed={isReminderActive}
                        className={`rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isMobile ? 'min-h-[42px] px-3 py-2' : 'px-3 py-2'
                        } ${
                          isReminderActive
                            ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#0D3B2E] dark:text-[#E5C364]'
                            : 'border-[#D4AF37]/30 text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80 hover:border-[#D4AF37]'
                        }`}
                      >
                        {isReminderActive ? (
                          <BellRing className="w-3.5 h-3.5 text-[#CFA33E]" />
                        ) : (
                          <Bell className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isReminderActive
                            ? settings.language === 'ar'
                              ? isMobile
                                ? 'مفعّل'
                                : 'مفعّل بالتذكير الصوتي'
                              : 'Voice Reminder On'
                            : settings.language === 'ar'
                            ? 'تذكير صوتي'
                            : 'Set Reminder'}
                        </span>
                      </button>

                      {item.audioUrl ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onStartSequentialAdhkar(
                                audioPlayableFiltered,
                                Math.max(0, playableIdx)
                              )
                            }
                            title={
                              settings.language === 'ar'
                                ? 'ابدأ القراءة المتواصلة من هنا'
                                : 'Start continuous reading from here'
                            }
                            className={`rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                              isMobile ? 'min-h-[42px] px-3 py-2' : 'px-3 py-2'
                            }`}
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {settings.language === 'ar'
                                ? isMobile
                                  ? 'بالدور'
                                  : 'بالدور من هنا'
                                : 'Queue Here'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPlayDhikr(item)}
                            className={`rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                              isMobile ? 'min-h-[42px] px-4 py-2' : 'px-4 py-2'
                            }`}
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>{labels.listen}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#0D3B2E]/60 dark:text-[#FBF8F1]/65">
                          {settings.language === 'ar' ? 'نص موثق للقراءة' : 'Text Only'}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {displayedAdhkar.length < filtered.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 60)}
                  className="px-6 py-2.5 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-sm font-bold cursor-pointer shadow-sm"
                >
                  {settings.language === 'ar'
                    ? `عرض المزيد من الأذكار (${displayedAdhkar.length} / ${filtered.length})`
                    : `Show more Adhkar (${displayedAdhkar.length} / ${filtered.length})`}
                </button>
              </div>
            )}
          </>
        )
      ) : (
        <div className="adaptive-grid-names">
          {filteredNames.map((entry) => {
            const isExpanded = expandedNameId === entry.id;
            return (
              <article
                key={entry.id}
                className="rounded-2xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-5 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-clock w-8 h-8 rounded-xl bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center justify-center shrink-0">
                      {entry.id}
                    </span>
                    <span className="text-[11px] font-semibold text-[#8A6518] dark:text-[#E5C364]/80">
                      {settings.language === 'ar' ? 'أسماء الله الحسنى' : '99 Names of Allah'}
                    </span>
                  </div>

                  <div
                    dir="rtl"
                    style={{fontSize: `${Math.max(26, settings.adhkarFontSize + 4)}px`}}
                    className="font-quran text-center font-bold text-[#0D3B2E] dark:text-[#E5C364] py-1"
                  >
                    {entry.nameArabic}
                  </div>

                  <p
                    dir="rtl"
                    className="text-sm font-medium text-[#0D3B2E] dark:text-[#FBF8F1] leading-relaxed"
                  >
                    {entry.meaning}
                  </p>
                </div>

                {entry.explanation && (
                  <div className="border-t border-[#D4AF37]/15 pt-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setExpandedNameId(isExpanded ? null : entry.id)}
                      className="text-xs font-bold text-[#8A6518] dark:text-[#E5C364] flex items-center gap-1 cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isExpanded
                          ? settings.language === 'ar'
                            ? 'إخفاء الشرح'
                            : 'Hide Explanation'
                          : settings.language === 'ar'
                          ? 'عرض شرح الاسم (القحطاني)'
                          : 'Read Explanation'}
                      </span>
                    </button>

                    {isExpanded && (
                      <p
                        dir="rtl"
                        className="text-xs text-[#0D3B2E]/85 dark:text-[#FBF8F1]/85 leading-7 whitespace-pre-line bg-white/70 dark:bg-[#08241C] rounded-xl p-3 border border-[#D4AF37]/20"
                      >
                        {entry.explanation}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
