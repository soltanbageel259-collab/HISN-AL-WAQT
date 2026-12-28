import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BellRing,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  AudioPlaybackState,
  DhikrCategory,
  DhikrItem,
  NameOfAllah,
} from '../types';
import {
  ADHKAR_PLAYBACK_RATES,
  ADHKAR_RECITERS,
  clampAdhkarVolume,
  countReciterCoverage,
  DEFAULT_QURANIC_DUA_RECITER_ID,
  getGeneralAdhkarReciter,
  getQuranicDuaReciter,
  isQuranicDuaItem,
  resolveAdhkarAudio,
  type AdhkarReciterMapsById,
} from '../data/adhkarReciters';
import type {UILabels} from '../utils/i18n';
import {extractHisnChapters} from '../utils/islamicDatasets';
import {prefetchAudioUrls} from '../utils/adhkarAudioEngine';

let cachedNamesOfAllah: NameOfAllah[] | null = null;

interface AdhkarViewProps {
  adhkar: DhikrItem[];
  favoriteIds: string[];
  settings: AppSettings;
  labels: UILabels;
  reciterMaps?: AdhkarReciterMapsById;
  activeAudioState?: AudioPlaybackState | null;
  activeSequentialDhikrId?: string;
  isSequentialPlaying?: boolean;
  sequentialPosition?: {index: number; total: number} | null;
  onToggleFavorite: (id: string) => void;
  onPlayDhikr: (item: DhikrItem) => void;
  onPreviewReciter?: (url: string, title: string, subtitle: string) => void;
  onToggleGlobalPlay?: () => void;
  onStopGlobalAudio?: () => void;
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
  reciterMaps = {},
  activeAudioState = null,
  activeSequentialDhikrId,
  isSequentialPlaying,
  sequentialPosition,
  onToggleFavorite,
  onPlayDhikr,
  onPreviewReciter,
  onToggleGlobalPlay,
  onStopGlobalAudio,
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
  const [showReciterModal, setShowReciterModal] = useState(false);
  const [reciterModalTab, setReciterModalTab] = useState<'general' | 'quranic'>('general');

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

  const selectedReciterId = settings.selectedAdhkarReciterId;
  const selectedQuranicDuaReciterId =
    settings.selectedQuranicDuaReciterId ?? DEFAULT_QURANIC_DUA_RECITER_ID;
  const activeGeneralReciter = useMemo(
    () => getGeneralAdhkarReciter(selectedReciterId),
    [selectedReciterId]
  );
  const activeQuranicReciter = useMemo(
    () => getQuranicDuaReciter(selectedQuranicDuaReciterId),
    [selectedQuranicDuaReciterId]
  );
  const generalReciters = useMemo(
    () => ADHKAR_RECITERS.filter((r) => r.mode !== 'quranic_reciter'),
    []
  );
  const quranicReciters = useMemo(
    () => ADHKAR_RECITERS.filter((r) => r.mode === 'quranic_reciter'),
    []
  );
  const isArabic = settings.language === 'ar';
  const audioVolume = clampAdhkarVolume(settings.adhkarAudioVolume ?? 0.85);
  const audioMuted = Boolean(settings.adhkarAudioMuted);
  const audioRate = settings.adhkarAudioRate ?? 1;
  const isAdhkarAudioActive = activeAudioState?.category === 'adhkar';

  // Close selector modal on Escape key
  useEffect(() => {
    if (!showReciterModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowReciterModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showReciterModal]);

  const audioPlayableFiltered = useMemo(
    () =>
      filtered.filter((d) =>
        Boolean(
          resolveAdhkarAudio(d, selectedReciterId, reciterMaps, selectedQuranicDuaReciterId)
        )
      ),
    [filtered, selectedReciterId, reciterMaps, selectedQuranicDuaReciterId]
  );

  // Silently warm cache for the first 3 playable Adhkar of the selected Sheikhs
  useEffect(() => {
    if (viewMode !== 'adhkar') return;
    const urls = Array.from(
      new Set(
        audioPlayableFiltered
          .slice(0, 6)
          .map(
            (item) =>
              resolveAdhkarAudio(item, selectedReciterId, reciterMaps, selectedQuranicDuaReciterId)
                ?.url
          )
          .filter((u): u is string => Boolean(u))
      )
    ).slice(0, 3);
    if (urls.length > 0) {
      prefetchAudioUrls(urls);
    }
  }, [viewMode, audioPlayableFiltered, selectedReciterId, reciterMaps, selectedQuranicDuaReciterId]);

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
                  onClick={() => setShowReciterModal(true)}
                  className="px-3.5 py-2 rounded-xl border-2 border-[#D4AF37]/70 bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                  <span>{isArabic ? 'اختيار صوت الشيخ' : 'Choose Sheikh Voice'}</span>
                </button>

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
                const resolvedAudio = resolveAdhkarAudio(
                  item,
                  selectedReciterId,
                  reciterMaps,
                  selectedQuranicDuaReciterId
                );
                const itemReciter = isQuranicDuaItem(item)
                  ? activeQuranicReciter
                  : activeGeneralReciter;
                const isWaitingMap =
                  itemReciter.mode === 'chapter_map' && !reciterMaps[itemReciter.id];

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

                      {resolvedAudio ? (
                        <div className="flex flex-col items-end gap-1 max-w-full">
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
                                isArabic
                                  ? 'ابدأ القراءة المتواصلة من هنا'
                                  : 'Start continuous reading from here'
                              }
                              className={`rounded-xl border border-[#D4AF37]/40 bg-white dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                                isMobile ? 'min-h-[42px] px-3 py-2' : 'px-3 py-2'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>
                                {isArabic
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
                          {(resolvedAudio.scope === 'chapter' || isQuranicDuaItem(item)) && (
                            <span className="text-[11px] font-medium text-[#8A6518] dark:text-[#E5C364]/85 text-end">
                              {resolvedAudio.scope === 'chapter'
                                ? isArabic
                                  ? `تسجيل الباب كاملاً · ${resolvedAudio.reciterNameAr}`
                                  : `Full chapter recording · ${resolvedAudio.reciterNameEn}`
                                : isArabic
                                ? resolvedAudio.reciterNameAr
                                : resolvedAudio.reciterNameEn}
                            </span>
                          )}
                        </div>
                      ) : isWaitingMap ? (
                        <span className="text-[11px] font-semibold text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70">
                          {isArabic
                            ? 'جاري تحميل مكتبة الشيخ...'
                            : 'Loading Sheikh library...'}
                        </span>
                      ) : (
                        <span
                          role="status"
                          className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/50 border border-amber-400/35 px-2.5 py-1.5 rounded-lg"
                        >
                          {itemReciter.mode !== 'item'
                            ? isArabic
                              ? 'التسجيل غير متوفر بصوت الشيخ المختار'
                              : 'Unavailable in selected Sheikh voice'
                            : isArabic
                            ? 'نص موثق للقراءة'
                            : 'Text Only'}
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

      {/* Unified «اختيار صوت الشيخ» & Persistent Adhkar Audio Settings Modal */}
      {showReciterModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="adhkar-reciter-modal-title"
          onClick={() => setShowReciterModal(false)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FAF6EC] dark:bg-[#0B2B22] border border-[#D4AF37]/45 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 bg-[#0D3B2E] text-[#FBF8F1] border-b border-[#D4AF37]/35 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#E5C364] shrink-0">
                  <Headphones className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="adhkar-reciter-modal-title"
                    className="text-base font-bold text-[#E5C364] truncate"
                  >
                    {isArabic ? 'اختيار صوت الشيخ وإعدادات الصوت' : 'Choose Sheikh Voice & Audio'}
                  </h3>
                  <p className="text-[11px] text-[#FBF8F1]/80 truncate">
                    {isArabic
                      ? 'يُطبَّق الاختيار تلقائياً على جميع أقسام الأذكار ويُحفظ دائماً'
                      : 'Applies globally to all Adhkar sections and saves permanently'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReciterModal(false)}
                aria-label={isArabic ? 'إغلاق' : 'Close'}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#FBF8F1] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
              {/* Persistent Audio Controls */}
              <section className="rounded-2xl bg-white dark:bg-[#08241C] border border-[#D4AF37]/30 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                      {isArabic ? 'إعدادات صوت الأذكار' : 'Adhkar Audio Controls'}
                    </div>
                    <div className="text-[11px] text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80 space-y-0.5 mt-1">
                      <div>
                        <span className="font-semibold text-[#8A6518] dark:text-[#E5C364]">
                          {isArabic ? 'الأذكار اليومية:' : 'Daily Adhkar:'}
                        </span>{' '}
                        {isArabic ? activeGeneralReciter.nameAr : activeGeneralReciter.nameEn}
                      </div>
                      <div>
                        <span className="font-semibold text-[#8A6518] dark:text-[#E5C364]">
                          {isArabic ? 'الأدعية القرآنية:' : 'Quranic Duas:'}
                        </span>{' '}
                        {isArabic ? activeQuranicReciter.nameAr : activeQuranicReciter.nameEn}
                      </div>
                    </div>
                  </div>

                  {/* Active Track Play/Pause/Resume & Stop */}
                  {isAdhkarAudioActive && activeAudioState && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleGlobalPlay?.()}
                        className="px-3 py-1.5 rounded-xl bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {activeAudioState.isPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>{isArabic ? 'إيقاف مؤقت' : 'Pause'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>{isArabic ? 'استئناف' : 'Resume'}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onStopGlobalAudio?.()}
                        className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                        <span>{isArabic ? 'إيقاف' : 'Stop'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Volume & Mute */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({adhkarAudioMuted: !audioMuted})}
                    aria-label={audioMuted ? (isArabic ? 'إلغاء الكتم' : 'Unmute') : (isArabic ? 'كتم الصوت' : 'Mute')}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      audioMuted
                        ? 'bg-rose-600/15 border-rose-500/50 text-rose-700 dark:text-rose-300'
                        : 'bg-[#FAF6EC] dark:bg-[#0D3227] border-[#D4AF37]/35 text-[#0D3B2E] dark:text-[#E5C364]'
                    }`}
                  >
                    {audioMuted ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                    <span>{audioMuted ? (isArabic ? 'مكتوم' : 'Muted') : (isArabic ? 'كتم' : 'Mute')}</span>
                  </button>

                  <div className="flex-1 flex items-center gap-2 min-w-0">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={audioMuted ? 0 : Math.round(audioVolume * 100)}
                      aria-label={isArabic ? 'مستوى الصوت' : 'Volume'}
                      onChange={(e) => {
                        const nextVol = clampAdhkarVolume(Number(e.target.value) / 100);
                        onUpdateSettings({
                          adhkarAudioVolume: nextVol,
                          adhkarAudioMuted: nextVol === 0,
                        });
                      }}
                      className="w-full accent-[#0D3B2E] dark:accent-[#D4AF37] cursor-pointer"
                    />
                    <span className="font-clock text-xs font-bold text-[#0D3B2E] dark:text-[#E5C364] w-10 text-end shrink-0">
                      {audioMuted ? '0%' : `${Math.round(audioVolume * 100)}%`}
                    </span>
                  </div>
                </div>

                {/* Playback Speed */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85">
                    {isArabic ? 'سرعة القراءة' : 'Playback Speed'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ADHKAR_PLAYBACK_RATES.map((rate) => {
                      const active = audioRate === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => onUpdateSettings({adhkarAudioRate: rate})}
                          className={`font-clock px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D3B2E] text-[#E5C364] border-[#D4AF37]'
                              : 'bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/25 hover:border-[#D4AF37]'
                          }`}
                        >
                          {rate}x
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70">
                  {isArabic
                    ? 'تُحفظ إعدادات الصوت والشيخ المختار تلقائياً وتبقى كما هي عند إغلاق التطبيق وإعادة فتحه.'
                    : 'Your chosen Sheikh and audio preferences save automatically across app restarts.'}
                </p>
              </section>

              {/* Two Independent Sheikh Selection Slots */}
              <section className="space-y-3">
                <div
                  role="tablist"
                  aria-label={isArabic ? 'أقسام اختيار الشيخ' : 'Sheikh selector sections'}
                  className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EFE7D4] dark:bg-[#08241C] border border-[#D4AF37]/30"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={reciterModalTab === 'general'}
                    onClick={() => setReciterModalTab('general')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      reciterModalTab === 'general'
                        ? 'bg-[#0D3B2E] text-[#E5C364] shadow-sm'
                        : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {isArabic
                      ? `أذكار حصن المسلم (${generalReciters.length})`
                      : `Daily Adhkar (${generalReciters.length})`}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={reciterModalTab === 'quranic'}
                    onClick={() => setReciterModalTab('quranic')}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      reciterModalTab === 'quranic'
                        ? 'bg-[#0D3B2E] text-[#E5C364] shadow-sm'
                        : 'text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {isArabic
                      ? `الأدعية القرآنية (${quranicReciters.length})`
                      : `Quranic Duas (${quranicReciters.length})`}
                  </button>
                </div>

                <p className="text-[11px] text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75 leading-relaxed px-1">
                  {reciterModalTab === 'general'
                    ? isArabic
                      ? 'الشيخ الذي تختاره هنا يُطبَّق على جميع أذكار حصن المسلم اليومية فقط، ولا يغيّر قارئ الأدعية القرآنية.'
                      : 'The Sheikh chosen here applies only to daily Hisn al-Muslim Adhkar and will not change your Quranic Dua reciter.'
                    : isArabic
                    ? 'القارئ الذي تختاره هنا يُطبَّق على الأدعية القرآنية الـ 24 فقط، ولا يغيّر شيخ الأذكار اليومية.'
                    : 'The reciter chosen here applies only to the 24 Quranic duas and will not change your daily Adhkar Sheikh.'}
                </p>

                <div className="space-y-3">
                  {(reciterModalTab === 'general' ? generalReciters : quranicReciters).map(
                    (reciter) => {
                      const isSelected =
                        reciterModalTab === 'general'
                          ? activeGeneralReciter.id === reciter.id
                          : activeQuranicReciter.id === reciter.id;
                      const mapLoaded =
                        reciter.mode !== 'chapter_map' || Boolean(reciterMaps[reciter.id]);
                      const coverage = mapLoaded
                        ? countReciterCoverage(
                            adhkar,
                            reciter.id,
                            reciterMaps,
                            reciterModalTab === 'general' ? 'general' : 'quranic'
                          )
                        : null;
                      const isPreviewingThis =
                        isAdhkarAudioActive &&
                        activeAudioState?.src === reciter.previewUrl &&
                        activeAudioState?.isPlaying;

                      return (
                        <div
                          key={reciter.id}
                          className={`rounded-2xl p-4 border space-y-3 transition-colors ${
                            isSelected
                              ? 'bg-[#F2E9D2] dark:bg-[#144B3B] border-2 border-[#D4AF37]'
                              : 'bg-white dark:bg-[#08241C] border-[#D4AF37]/30'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                                  {isArabic ? reciter.nameAr : reciter.nameEn}
                                </h4>
                                {isSelected && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D3B2E] bg-[#D4AF37] px-2 py-0.5 rounded-lg">
                                    <Check className="w-3 h-3" />
                                    {isArabic ? 'مُختار' : 'Active'}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/85 leading-relaxed">
                                {isArabic ? reciter.descriptionAr : reciter.descriptionEn}
                              </p>
                            </div>

                            <div className="text-end shrink-0">
                              {coverage ? (
                                <div className="text-[11px] font-bold font-clock text-[#0D3B2E] dark:text-[#E5C364] bg-[#EFE7D4] dark:bg-[#0D3227] border border-[#D4AF37]/30 px-2.5 py-1 rounded-lg">
                                  {isArabic
                                    ? `${coverage.matched} / ${coverage.total} متوفر`
                                    : `${coverage.matched} / ${coverage.total}`}
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#0D3B2E]/65 dark:text-[#FBF8F1]/70">
                                  {isArabic ? 'جاري التحميل...' : 'Loading...'}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-[11px] text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75 space-y-1 leading-relaxed bg-[#FAF6EC]/80 dark:bg-[#0D3227]/70 rounded-xl p-2.5 border border-[#D4AF37]/15">
                            <div>{isArabic ? reciter.scopeNoteAr : reciter.scopeNoteEn}</div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>
                                {isArabic ? 'المصدر:' : 'Source:'}{' '}
                                {isArabic ? reciter.sourceNameAr : reciter.sourceNameEn}
                              </span>
                              {reciter.sourcePageUrl && (
                                <a
                                  href={reciter.sourcePageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[#8A6518] dark:text-[#E5C364] underline hover:opacity-80"
                                >
                                  <span>{isArabic ? 'صفحة المصدر' : 'Source Page'}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            <div>{isArabic ? reciter.licenseNoteAr : reciter.licenseNoteEn}</div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isPreviewingThis) {
                                  onToggleGlobalPlay?.();
                                } else {
                                  onPreviewReciter?.(
                                    reciter.previewUrl,
                                    isArabic ? reciter.previewLabelAr : reciter.previewLabelEn,
                                    isArabic ? reciter.sourceNameAr : reciter.sourceNameEn
                                  );
                                }
                              }}
                              className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/45 bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              {isPreviewingThis ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <span>{isArabic ? 'إيقاف المعاينة' : 'Pause Preview'}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  <span>{isArabic ? 'معاينة الصوت' : 'Preview Voice'}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (reciterModalTab === 'general') {
                                  onUpdateSettings({selectedAdhkarReciterId: reciter.id});
                                } else {
                                  onUpdateSettings({selectedQuranicDuaReciterId: reciter.id});
                                }
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#D4AF37] text-[#0D3B2E]'
                                  : 'bg-[#0D3B2E] text-[#E5C364] hover:bg-[#134E3D]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                              <span>
                                {reciterModalTab === 'general'
                                  ? isSelected
                                    ? isArabic
                                      ? 'مُختار للأذكار اليومية'
                                      : 'Selected for Daily Adhkar'
                                    : isArabic
                                    ? 'اختيار للأذكار اليومية'
                                    : 'Select for Daily Adhkar'
                                  : isSelected
                                  ? isArabic
                                    ? 'مُختار للأدعية القرآنية'
                                    : 'Selected for Quranic Duas'
                                  : isArabic
                                  ? 'اختيار للأدعية القرآنية'
                                  : 'Select for Quranic Duas'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    }
                  )}

                  {reciterModalTab === 'general' && (
                    <div className="rounded-2xl p-4 border border-dashed border-[#D4AF37]/45 bg-[#FAF6EC]/70 dark:bg-[#08241C]/70 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                            {isArabic
                              ? 'الكتاب الصوتي الكامل — الأستاذ وليد أبو زياد'
                              : 'Full Audiobook — Waleed Abu Ziyad'}
                          </h4>
                          <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                            {isArabic
                              ? 'ملف صوتي واحد متصل (26.7 MB) يضم مختارات حصن المسلم كاملة — غير مقسم على الأبواب أو الأذكار الفردية.'
                              : 'Single continuous audiobook MP3 (26.7 MB) covering selected Hisn al-Muslim chapters — not split per dhikr.'}
                          </p>
                        </div>
                        <a
                          href="https://islamhouse.com/ar/audios/289179/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8A6518] dark:text-[#E5C364] underline hover:opacity-80 shrink-0"
                        >
                          <span>{isArabic ? 'صفحة المصدر' : 'Source Page'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const fullUrl =
                              'https://d1.islamhouse.com/data/ar/ih_sounds/single_01/ar_Hisn_Almuslim_AboZyad.mp3';
                            const isPlayingThis =
                              isAdhkarAudioActive &&
                              activeAudioState?.src === fullUrl &&
                              activeAudioState?.isPlaying;
                            if (isPlayingThis) {
                              onToggleGlobalPlay?.();
                            } else {
                              onPreviewReciter?.(
                                fullUrl,
                                isArabic
                                  ? 'حصن المسلم كاملاً — الأستاذ وليد أبو زياد'
                                  : 'Hisn al-Muslim Full Audio — Waleed Abu Ziyad',
                                isArabic ? 'موقع دار الإسلام (IslamHouse)' : 'IslamHouse.com'
                              );
                            }
                          }}
                          className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/45 bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#E5C364] hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {isAdhkarAudioActive &&
                          activeAudioState?.src ===
                            'https://d1.islamhouse.com/data/ar/ih_sounds/single_01/ar_Hisn_Almuslim_AboZyad.mp3' &&
                          activeAudioState?.isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>{isArabic ? 'إيقاف الكتاب الصوتي' : 'Pause Audiobook'}</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>{isArabic ? 'استماع للكتاب كاملاً' : 'Play Full Audiobook'}</span>
                            </>
                          )}
                        </button>
                        <span className="text-[11px] font-medium text-[#0D3B2E]/65 dark:text-[#FBF8F1]/65">
                          {isArabic ? 'استماع مباشر فقط' : 'Continuous play only'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
