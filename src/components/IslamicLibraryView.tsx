import React, {useEffect, useMemo, useState} from 'react';
import {
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Library,
  Loader2,
  ScrollText,
  Search,
  Shield,
} from 'lucide-react';
import {
  HADITH_COLLECTIONS,
  ISLAMIC_REFERENCE_BOOKS,
  PILLARS_OF_IMAN,
  PILLARS_OF_ISLAM,
  translateHadithSectionAr,
  type HadithCollectionMeta,
  type IslamicReferenceBook,
} from '../data/islamicLibraryData';
import type {AppSettings} from '../types';

type LibrarySectionTab = 'hadith' | 'qbook' | 'aqeedah';
type QbookFilter = 'all' | 'tafseer' | 'quran_science' | 'mushaf_edition';

interface HadithEntry {
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades?: {name?: string; grade?: string}[];
  reference?: {book?: number; hadith?: number};
}

interface HadithSectionIndexItem {
  name: string;
  lastHadith: number;
  sections: Record<string, string>;
}

type HadithIndexMap = Record<string, HadithSectionIndexItem>;

interface IslamicLibraryViewProps {
  settings: AppSettings;
  onOpenQuranWithOptions?: (opts: {scriptId?: string; editionId?: string}) => void;
}

const STORAGE_SAVED_HADITH_KEY = 'hisn_al_waqt_saved_hadith_v1';
const HADITH_CDN_BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

let cachedHadithIndex: HadithIndexMap | null = null;
const cachedHadithChapters: Record<string, HadithEntry[]> = {};

function toArabicIndic(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('');
}

function normalizeSearch(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

export const IslamicLibraryView: React.FC<IslamicLibraryViewProps> = ({
  settings,
  onOpenQuranWithOptions,
}) => {
  const isAr = settings.language === 'ar';

  const [activeSection, setActiveSection] = useState<LibrarySectionTab>('hadith');
  const [selectedCollectionId, setSelectedCollectionId] =
    useState<HadithCollectionMeta['id']>('nawawi');
  const [selectedBookNum, setSelectedBookNum] = useState<string>('1');
  const [hadithLang, setHadithLang] = useState<'ar' | 'en'>('ar');
  const [hadithIndex, setHadithIndex] = useState<HadithIndexMap>(() => cachedHadithIndex || {});
  const [hadithCache, setHadithCache] = useState<Record<string, HadithEntry[]>>(
    () => ({...cachedHadithChapters})
  );
  const [loadingHadith, setLoadingHadith] = useState(false);
  const [hadithError, setHadithError] = useState<string | null>(null);
  const [hadithSearch, setHadithSearch] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_HADITH_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [qbookFilter, setQbookFilter] = useState<QbookFilter>('all');
  const [bookSearch, setBookSearch] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_HADITH_KEY, JSON.stringify(savedKeys));
    } catch {
      // ignore storage errors
    }
  }, [savedKeys]);

  // Load compact hadith index once (58 KB) and keep cached across tab switches
  useEffect(() => {
    if (cachedHadithIndex) return;
    fetch('/data/hadith-index.json')
      .then((res) => res.json())
      .then((data: HadithIndexMap) => {
        if (data && typeof data === 'object') {
          cachedHadithIndex = data;
          setHadithIndex(data);
        }
      })
      .catch(() => {});
  }, []);

  const selectedCollection = useMemo(
    () => HADITH_COLLECTIONS.find((c) => c.id === selectedCollectionId) || HADITH_COLLECTIONS[0],
    [selectedCollectionId]
  );

  const availableBookNumbers = useMemo(() => {
    const info = hadithIndex[selectedCollectionId];
    if (!info || !info.sections) return [];
    return Object.entries(info.sections)
      .filter(([num, title]) => num !== '0' && Boolean(title && title.trim()))
      .sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [hadithIndex, selectedCollectionId]);

  // Ensure selectedBookNum exists when switching collections
  useEffect(() => {
    if (selectedCollection.tier === 'primary_sunnah' && availableBookNumbers.length > 0) {
      const exists = availableBookNumbers.some(([num]) => num === selectedBookNum);
      if (!exists) {
        setSelectedBookNum(availableBookNumbers[0][0]);
      }
    }
  }, [selectedCollection.tier, availableBookNumbers, selectedBookNum]);

  const cacheKey =
    selectedCollection.tier === 'offline_core'
      ? `${selectedCollectionId}:${hadithLang}:full`
      : `${selectedCollectionId}:${hadithLang}:s${selectedBookNum}`;

  // Fetch active Hadith collection / section
  useEffect(() => {
    if (activeSection !== 'hadith') return;
    if (hadithCache[cacheKey]) {
      setHadithError(null);
      return;
    }

    let cancelled = false;
    setLoadingHadith(true);
    setHadithError(null);

    const load = async () => {
      try {
        let url: string;
        if (selectedCollection.tier === 'offline_core') {
          if (hadithLang === 'ar' && selectedCollection.localPath) {
            url = selectedCollection.localPath;
          } else {
            url = `${HADITH_CDN_BASE}/${hadithLang === 'ar' ? 'ara' : 'eng'}-${selectedCollectionId}.min.json`;
          }
        } else {
          url = `${HADITH_CDN_BASE}/${hadithLang === 'ar' ? 'ara' : 'eng'}-${selectedCollectionId}/sections/${selectedBookNum}.min.json`;
        }

        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as {hadiths?: HadithEntry[]};
        const rows = Array.isArray(json?.hadiths)
          ? json.hadiths.filter((h) => h && typeof h.text === 'string' && h.text.trim().length > 0)
          : [];
        cachedHadithChapters[cacheKey] = rows;
        if (!cancelled) {
          setHadithCache((prev) => ({...prev, [cacheKey]: rows}));
          if (rows.length === 0) {
            setHadithError(
              isAr ? 'لا توجد أحاديث متاحة في هذا الباب حالياً.' : 'No hadiths available for this section.'
            );
          }
        }
      } catch {
        if (!cancelled) {
          setHadithError(
            isAr
              ? 'تعذّر تحميل هذا الكتاب الآن. تحقق من الاتصال بالإنترنت أو تصفّح الأربعين النووية والأحاديث القدسية المتاحة بدون نت.'
              : 'Could not load this chapter right now. Check your connection or browse the offline core collections.'
          );
        }
      } finally {
        if (!cancelled) setLoadingHadith(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeSection, cacheKey, hadithCache, hadithLang, isAr, selectedBookNum, selectedCollection]);

  const activeHadiths = useMemo(() => {
    const rows = hadithCache[cacheKey] || [];
    const q = normalizeSearch(hadithSearch);
    return rows.filter((h) => {
      const hKey = `${selectedCollectionId}:${h.hadithnumber}`;
      if (showSavedOnly && !savedKeys.includes(hKey)) return false;
      if (!q) return true;
      return normalizeSearch(h.text).includes(q) || String(h.hadithnumber).includes(q);
    });
  }, [cacheKey, hadithCache, hadithSearch, savedKeys, selectedCollectionId, showSavedOnly]);

  const hadithScienceBooks = useMemo(
    () => ISLAMIC_REFERENCE_BOOKS.filter((b) => b.section === 'hadith_science'),
    []
  );

  const hadithRefCollections = useMemo(
    () => ISLAMIC_REFERENCE_BOOKS.filter((b) => b.section === 'hadith_collection_ref'),
    []
  );

  const qbookItems = useMemo(() => {
    const q = normalizeSearch(bookSearch);
    return ISLAMIC_REFERENCE_BOOKS.filter((b) => {
      if (b.section !== 'tafseer' && b.section !== 'quran_science' && b.section !== 'mushaf_edition') {
        return false;
      }
      if (qbookFilter !== 'all' && b.section !== qbookFilter) return false;
      if (!q) return true;
      return (
        normalizeSearch(b.titleAr).includes(q) ||
        normalizeSearch(b.titleEn).includes(q) ||
        normalizeSearch(b.authorAr).includes(q) ||
        normalizeSearch(b.summaryAr).includes(q)
      );
    });
  }, [bookSearch, qbookFilter]);

  const aqeedahBooks = useMemo(() => {
    const q = normalizeSearch(bookSearch);
    return ISLAMIC_REFERENCE_BOOKS.filter((b) => {
      if (b.section !== 'aqeedah') return false;
      if (!q) return true;
      return (
        normalizeSearch(b.titleAr).includes(q) ||
        normalizeSearch(b.titleEn).includes(q) ||
        normalizeSearch(b.authorAr).includes(q) ||
        normalizeSearch(b.summaryAr).includes(q)
      );
    });
  }, [bookSearch]);

  const toggleSaved = (hKey: string) => {
    setSavedKeys((prev) =>
      prev.includes(hKey) ? prev.filter((k) => k !== hKey) : [...prev, hKey]
    );
  };

  const copyHadithText = (hKey: string, text: string, label: string) => {
    const payload = `${text}\n— ${label}`;
    navigator.clipboard?.writeText(payload).catch(() => {});
    setCopiedKey(hKey);
    window.setTimeout(() => setCopiedKey((curr) => (curr === hKey ? null : curr)), 1800);
  };

  const handleBookAction = (book: IslamicReferenceBook) => {
    if (!book.builtInAction || !onOpenQuranWithOptions) return;
    if (book.builtInAction.kind === 'script') {
      onOpenQuranWithOptions({scriptId: book.builtInAction.targetId});
    } else {
      onOpenQuranWithOptions({editionId: book.builtInAction.targetId});
    }
  };

  const sectionLabelMap: Record<IslamicReferenceBook['section'], string> = {
    hadith_science: isAr ? 'علوم الحديث' : 'Hadith Science',
    hadith_collection_ref: isAr ? 'مسانيد ومصنفات' : 'Musnads & Collections',
    tafseer: isAr ? 'التفسير' : 'Tafseer',
    quran_science: isAr ? 'علوم القرآن' : 'Quran Sciences',
    mushaf_edition: isAr ? 'المصاحف والقراءات' : 'Mushaf & Riwayat',
    aqeedah: isAr ? 'العقيدة والتوحيد' : 'Aqeedah',
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="adaptive-page">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[#0D3B2E] text-[#FBF8F1] border border-[#D4AF37]/40 p-5 sm:p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[#E5C364] text-xs font-semibold">
              <Library className="w-4 h-4" />
              <span>{isAr ? 'مصادر موثّقة بدون تكرار' : 'Deduplicated Authentic References'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold font-quran text-[#E5C364]">
              {isAr ? 'المكتبة الإسلامية الشاملة' : 'Islamic Knowledge Library'}
            </h1>
            <p className="text-xs sm:text-sm text-[#FBF8F1]/80 max-w-2xl leading-relaxed">
              {isAr
                ? 'دواوين السنة النبوية وموسوعة التفسير وعلوم القرآن والعقيدة والتوحيد في مكان واحد منظّم، مع ربط مباشر بقارئ المصحف والأذكار دون تكرار المحتوى الموجود.'
                : 'Authentic Hadith collections, Tafseer & Quranic sciences, and Aqeedah foundations—organized without duplicating built-in Quran or Adhkar content.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {[
              {id: 'hadith' as const, labelAr: 'الأحاديث النبوية', labelEn: 'Hadith', Icon: ScrollText},
              {id: 'qbook' as const, labelAr: 'علوم القرآن والتفسير', labelEn: 'Quran & Tafseer', Icon: BookOpen},
              {id: 'aqeedah' as const, labelAr: 'العقيدة والتوحيد', labelEn: 'Aqeedah', Icon: Shield},
            ].map(({id, labelAr, labelEn, Icon}) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSection(id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E5C364] text-[#0D3B2E] border-[#E5C364]'
                      : 'bg-white/10 text-[#FBF8F1] border-[#D4AF37]/30 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{isAr ? labelAr : labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== 1. HADITH COLLECTIONS & READER ==================== */}
      {activeSection === 'hadith' && (
        <div className="space-y-5">
          {/* Collection Selector Grid */}
          <div className="adaptive-grid-tiles">
            {HADITH_COLLECTIONS.map((col) => {
              const isSelected = col.id === selectedCollectionId;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setSelectedCollectionId(col.id);
                    setHadithSearch('');
                    setShowSavedOnly(false);
                  }}
                  className={`text-start rounded-xl p-4 border transition-colors cursor-pointer flex flex-col gap-1.5 ${
                    isSelected
                      ? 'bg-[#0D3B2E] text-[#FBF8F1] border-[#D4AF37]'
                      : 'bg-[#FAF6EC] dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/30 hover:border-[#D4AF37]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`font-bold text-sm ${isSelected ? 'text-[#E5C364]' : ''}`}>
                      {isAr ? col.nameAr : col.nameEn}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        col.tier === 'offline_core'
                          ? isSelected
                            ? 'bg-[#E5C364]/20 text-[#E5C364]'
                            : 'bg-[#0D3B2E]/10 dark:bg-[#E5C364]/15 text-[#0D3B2E] dark:text-[#E5C364]'
                          : isSelected
                          ? 'bg-white/15 text-[#FBF8F1]'
                          : 'bg-[#EFE7D4] dark:bg-[#08241C] text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80'
                      }`}
                    >
                      {col.tier === 'offline_core'
                        ? isAr
                          ? 'بدون نت'
                          : 'Offline'
                        : isAr
                        ? 'متصل بالأبواب'
                        : 'By Chapter'}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isSelected ? 'text-[#FBF8F1]/80' : 'text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70'
                    }`}
                  >
                    {isAr ? col.authorAr : col.authorEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Hadith Reader Panel */}
          <section className="rounded-2xl bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/40 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                  {isAr ? selectedCollection.nameAr : selectedCollection.nameEn}
                </h2>
                <p className="text-xs text-[#0D3B2E]/75 dark:text-[#FBF8F1]/75">
                  {isAr ? selectedCollection.descriptionAr : selectedCollection.descriptionEn}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setHadithLang('ar')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    hadithLang === 'ar'
                      ? 'bg-[#0D3B2E] text-[#E5C364] border-[#0D3B2E]'
                      : 'bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/30'
                  }`}
                >
                  العربية
                </button>
                <button
                  type="button"
                  onClick={() => setHadithLang('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    hadithLang === 'en'
                      ? 'bg-[#0D3B2E] text-[#E5C364] border-[#0D3B2E]'
                      : 'bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/30'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setShowSavedOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    showSavedOnly
                      ? 'bg-[#D4AF37] text-[#0D3B2E] border-[#D4AF37]'
                      : 'bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/30'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isAr ? `المحفوظة (${toArabicIndic(savedKeys.length)})` : `Saved (${savedKeys.length})`}</span>
                </button>
              </div>
            </div>

            {/* Chapter picker & Search */}
            <div className="flex flex-col sm:flex-row gap-3">
              {selectedCollection.tier === 'primary_sunnah' && availableBookNumbers.length > 0 && (
                <select
                  aria-label={isAr ? 'اختر الكتاب أو الباب' : 'Select chapter'}
                  value={selectedBookNum}
                  onChange={(e) => setSelectedBookNum(e.target.value)}
                  className="sm:w-72 bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 rounded-xl px-3 py-2 text-xs sm:text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                >
                  {availableBookNumbers.map(([num, title]) => (
                    <option key={num} value={num}>
                      {isAr
                        ? `كتاب ${toArabicIndic(Number(num))}: ${translateHadithSectionAr(title)}`
                        : `Book ${num}: ${title}`}
                    </option>
                  ))}
                </select>
              )}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/50 absolute top-2.5 start-3" />
                <input
                  type="search"
                  value={hadithSearch}
                  onChange={(e) => setHadithSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث في نص الحديث أو رقمه...' : 'Search hadith text or number...'}
                  className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 rounded-xl ps-9 pe-3 py-2 text-xs sm:text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>
            </div>

            {/* Hadith List */}
            {loadingHadith ? (
              <div className="py-12 flex items-center justify-center gap-2 text-[#0D3B2E] dark:text-[#E5C364] text-sm">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{isAr ? 'جارٍ تحميل الأحاديث الموثقة...' : 'Loading authentic hadiths...'}</span>
              </div>
            ) : hadithError ? (
              <div className="p-4 rounded-xl bg-[#EFE7D4] dark:bg-[#0D3227] border border-[#D4AF37]/30 text-xs sm:text-sm text-[#0D3B2E] dark:text-[#FBF8F1]">
                {hadithError}
              </div>
            ) : activeHadiths.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70">
                {isAr ? 'لا توجد نتائج مطابقة لبحثك.' : 'No matching hadiths found.'}
              </div>
            ) : (
              <div className="adaptive-grid-hadith max-h-[65dvh] overflow-y-auto pe-1">
                {activeHadiths.map((h) => {
                  const hKey = `${selectedCollectionId}:${h.hadithnumber}`;
                  const isSaved = savedKeys.includes(hKey);
                  const isCopied = copiedKey === hKey;
                  const refLabel = `${isAr ? selectedCollection.nameAr : selectedCollection.nameEn} · ${h.hadithnumber}`;
                  const primaryGrade = h.grades?.[0]?.grade;
                  return (
                    <article
                      key={hKey}
                      dir={hadithLang === 'ar' ? 'rtl' : 'ltr'}
                      className="rounded-xl bg-white dark:bg-[#0D3227] border border-[#D4AF37]/25 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#0D3B2E]/70 dark:text-[#E5C364]/90">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                            {isAr
                              ? `الحديث رقم ${toArabicIndic(h.hadithnumber)}`
                              : `Hadith #${h.hadithnumber}`}
                          </span>
                          {primaryGrade && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EFE7D4] dark:bg-[#08241C] border border-[#D4AF37]/30 text-[10px]">
                              {primaryGrade}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSaved(hKey)}
                            aria-label={isAr ? 'حفظ الحديث' : 'Bookmark hadith'}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              isSaved
                                ? 'bg-[#D4AF37] text-[#0D3B2E] border-[#D4AF37]'
                                : 'border-[#D4AF37]/30 hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D]'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => copyHadithText(hKey, h.text, refLabel)}
                            aria-label={isAr ? 'نسخ الحديث' : 'Copy hadith'}
                            className="p-1.5 rounded-lg border border-[#D4AF37]/30 hover:bg-[#EFE7D4] dark:hover:bg-[#134E3D] cursor-pointer"
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <p
                        className={
                          hadithLang === 'ar'
                            ? 'font-adhkar text-base sm:text-lg leading-[2.05] text-[#102A22] dark:text-[#F5F1E6]'
                            : 'text-sm leading-relaxed text-[#102A22] dark:text-[#F5F1E6]'
                        }
                      >
                        {h.text}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Additional Classical Hadith Collections (Musnads & Sunan) */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
              <Library className="w-4 h-4" />
              <span>
                {isAr
                  ? 'مسانيد ومصنفات حديثية إضافية'
                  : 'Additional Classical Hadith Collections'}
              </span>
            </h3>
            <div className="adaptive-grid-books">
              {hadithRefCollections.map((book) => (
                <article
                  key={book.id}
                  className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                        {isAr ? book.titleAr : book.titleEn}
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE7D4] dark:bg-[#08241C] text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 shrink-0">
                        {book.eraAr}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#0D3B2E]/75 dark:text-[#E5C364]/80">
                      {book.authorAr}
                    </p>
                    <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                      {book.summaryAr}
                    </p>
                  </div>
                  <a
                    href={book.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] hover:underline w-fit"
                  >
                    <span>{isAr ? 'فتح في المكتبة المرجعية' : 'Open Reference'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </article>
              ))}
            </div>
          </section>

          {/* Hadith Sciences Books Directory */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-[#0D3B2E] dark:text-[#E5C364] flex items-center gap-2">
              <BookMarked className="w-4 h-4" />
              <span>{isAr ? 'أمهات كتب علوم الحديث ومصطلحه' : 'Classical Hadith Science References'}</span>
            </h3>
            <div className="adaptive-grid-books">
              {hadithScienceBooks.map((book) => (
                <article
                  key={book.id}
                  className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                        {isAr ? book.titleAr : book.titleEn}
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE7D4] dark:bg-[#08241C] text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 shrink-0">
                        {book.eraAr}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#0D3B2E]/75 dark:text-[#E5C364]/80">
                      {book.authorAr}
                    </p>
                    <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                      {book.summaryAr}
                    </p>
                  </div>
                  <a
                    href={book.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] hover:underline w-fit"
                  >
                    <span>{isAr ? 'عرض في المكتبة المرجعية' : 'Open Reference'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== 2. QURAN SCIENCES, TAFSEER & MUSHAF EDITIONS ==================== */}
      {activeSection === 'qbook' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF6EC] dark:bg-[#08241C] border border-[#D4AF37]/30 rounded-2xl p-4">
            <div className="flex flex-wrap gap-2">
              {[
                {id: 'all' as const, labelAr: 'الكل', labelEn: 'All'},
                {id: 'tafseer' as const, labelAr: 'التفسير', labelEn: 'Tafseer'},
                {id: 'quran_science' as const, labelAr: 'علوم القرآن', labelEn: 'Quran Sciences'},
                {id: 'mushaf_edition' as const, labelAr: 'المصاحف والقراءات', labelEn: 'Mushaf & Riwayat'},
              ].map(({id, labelAr, labelEn}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setQbookFilter(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    qbookFilter === id
                      ? 'bg-[#0D3B2E] text-[#E5C364] border-[#0D3B2E]'
                      : 'bg-white dark:bg-[#0D3227] text-[#0D3B2E] dark:text-[#FBF8F1] border-[#D4AF37]/30'
                  }`}
                >
                  {isAr ? labelAr : labelEn}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/50 absolute top-2.5 start-3" />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder={isAr ? 'ابحث باسم الكتاب أو المؤلف...' : 'Search book or author...'}
                className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 rounded-xl ps-9 pe-3 py-1.5 text-xs sm:text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
            </div>
          </div>

          <div className="adaptive-grid-books">
            {qbookItems.map((book) => (
              <article
                key={book.id}
                className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/35 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFE7D4] dark:bg-[#08241C] text-[#0D3B2E] dark:text-[#E5C364]">
                      {sectionLabelMap[book.section]}
                    </span>
                    <span className="text-[10px] text-[#0D3B2E]/70 dark:text-[#FBF8F1]/70">
                      {book.eraAr}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                    {isAr ? book.titleAr : book.titleEn}
                  </h3>
                  <p className="text-xs font-medium text-[#0D3B2E]/75 dark:text-[#FBF8F1]/80">
                    {book.authorAr}
                  </p>
                  <p className="text-xs text-[#0D3B2E]/85 dark:text-[#FBF8F1]/80 leading-relaxed">
                    {book.summaryAr}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D4AF37]/20">
                  {book.builtInAction && onOpenQuranWithOptions ? (
                    <button
                      type="button"
                      onClick={() => handleBookAction(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-semibold hover:bg-[#134E3D] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{book.builtInAction.labelAr}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#0D3B2E]/60 dark:text-[#FBF8F1]/60">
                      {isAr ? 'مرجع تراثي معتمد' : 'Classical Reference'}
                    </span>
                  )}
                  <a
                    href={book.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] hover:underline"
                  >
                    <span>{isAr ? 'المصدر' : 'Source'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 3. AQEEDAH & FOUNDATIONS ==================== */}
      {activeSection === 'aqeedah' && (
        <div className="space-y-6">
          {/* Six Pillars of Iman */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {isAr ? 'أركان الإيمان الستة' : 'The Six Pillars of Iman'}
            </h2>
            <div className="adaptive-grid-books">
              {PILLARS_OF_IMAN.map((p) => (
                <article
                  key={`iman-${p.number}`}
                  className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/35 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#0D3B2E] text-[#E5C364] text-xs font-bold flex items-center justify-center shrink-0">
                      {toArabicIndic(p.number)}
                    </span>
                    <h3 className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                      {isAr ? p.titleAr : p.titleEn}
                    </h3>
                  </div>
                  <p className="text-xs text-[#0D3B2E]/85 dark:text-[#FBF8F1]/85 leading-relaxed">
                    {p.summaryAr}
                  </p>
                  <div className="pt-2 border-t border-[#D4AF37]/20 space-y-1">
                    <p className="font-quran text-sm text-[#0D3B2E] dark:text-[#F5F1E6] leading-loose">
                      {p.evidenceAr}
                    </p>
                    <p className="text-[11px] text-[#0D3B2E]/70 dark:text-[#E5C364]/80">
                      {p.evidenceSource}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Five Pillars of Islam */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
              {isAr ? 'أركان الإسلام الخمسة' : 'The Five Pillars of Islam'}
            </h2>
            <div className="adaptive-grid-tiles">
              {PILLARS_OF_ISLAM.map((p) => (
                <article
                  key={`islam-${p.number}`}
                  className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/35 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[#E5C364] text-[#0D3B2E] text-xs font-bold flex items-center justify-center shrink-0">
                      {toArabicIndic(p.number)}
                    </span>
                    <h3 className="font-bold text-xs sm:text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                      {isAr ? p.titleAr : p.titleEn}
                    </h3>
                  </div>
                  <p className="text-[11px] text-[#0D3B2E]/85 dark:text-[#FBF8F1]/85 leading-relaxed">
                    {p.summaryAr}
                  </p>
                  <p className="text-[10px] text-[#0D3B2E]/65 dark:text-[#E5C364]/75 pt-1 border-t border-[#D4AF37]/15">
                    {p.evidenceSource}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Aqeedah Books Directory */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#0D3B2E] dark:text-[#E5C364]">
                {isAr ? 'كتب العقيدة والتوحيد المعتمدة' : 'Foundational Aqeedah References'}
              </h2>
              <div className="relative sm:w-64">
                <Search className="w-4 h-4 text-[#0D3B2E]/50 dark:text-[#FBF8F1]/50 absolute top-2.5 start-3" />
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث في كتب العقيدة...' : 'Search Aqeedah books...'}
                  className="w-full bg-white dark:bg-[#0D3227] border border-[#D4AF37]/35 rounded-xl ps-9 pe-3 py-1.5 text-xs sm:text-sm text-[#0D3B2E] dark:text-[#FBF8F1] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                />
              </div>
            </div>
            <div className="adaptive-grid-books">
              {aqeedahBooks.map((book) => (
                <article
                  key={book.id}
                  className="rounded-xl bg-[#FAF6EC] dark:bg-[#0D3227] border border-[#D4AF37]/30 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm text-[#0D3B2E] dark:text-[#E5C364]">
                        {isAr ? book.titleAr : book.titleEn}
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE7D4] dark:bg-[#08241C] text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 shrink-0">
                        {book.eraAr}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#0D3B2E]/75 dark:text-[#E5C364]/80">
                      {book.authorAr}
                    </p>
                    <p className="text-xs text-[#0D3B2E]/80 dark:text-[#FBF8F1]/80 leading-relaxed">
                      {book.summaryAr}
                    </p>
                  </div>
                  <a
                    href={book.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D3B2E] dark:text-[#E5C364] hover:underline w-fit"
                  >
                    <span>{isAr ? 'فتح في مكتبة العقيدة' : 'Open Reference'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
