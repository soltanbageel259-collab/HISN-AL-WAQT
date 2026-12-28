import type {LanguageCode, PrayerName} from '../types';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl'},
  {code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr'},
  {code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr'},
  {code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr'},
  {code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr'},
  {code: 'ur', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl'},
  {code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', dir: 'ltr'},
  {code: 'ps', nativeName: 'پښتو', englishName: 'Pashto', dir: 'rtl'},
  {code: 'prs', nativeName: 'دری', englishName: 'Dari', dir: 'rtl'},
  {code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr'},
];

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}

export interface UILabels {
  appName: string;
  appSubtitle: string;
  navDashboard: string;
  navQuran: string;
  navRecitations: string;
  navAdhkar: string;
  navLibrary: string;
  navTasbeehAudio: string;
  navPrayer: string;
  navCalendar: string;
  navTv: string;
  navSettings: string;
  navAdmin: string;
  prayerTimesTitle: string;
  nextPrayer: string;
  iqamahIn: string;
  ayahOfTheDay: string;
  readInMushaf: string;
  holyQuran: string;
  readFullQuran: string;
  startReading: string;
  morningAdhkar: string;
  eveningAdhkar: string;
  nightAdhkar: string;
  daytimeAdhkar: string;
  viewMore: string;
  selectedMuezzin: string;
  previewListen: string;
  recitationsSub: string;
  adhkarLibrary: string;
  adhkarLibrarySub: string;
  tasbeehAudioSub: string;
  islamicCalendarSub: string;
  rotatingEvery20s: string;
  currentDhikr: string;
  quranicSupplications: string;
  offlineReady: string;
  onlineMode: string;
  installApp: string;
  prayers: Record<PrayerName, string>;
  sunrise: string;
  searchPlaceholder: string;
  favorites: string;
  all: string;
  maleVoicesOnlyNote: string;
  audioPlaybackOnlyNote: string;
  play: string;
  pause: string;
  listen: string;
  downloadOffline: string;
  savedOffline: string;
  changeMuezzin: string;
  fixedMuezzinNote: string;
}

const AR_LABELS: UILabels = {
  appName: 'حِصْنُ الوَقْت',
  appSubtitle: 'رفيقك الإسلامي المتكامل',
  navDashboard: 'الرئيسية',
  navQuran: 'القرآن الكريم',
  navRecitations: 'التلاوات الصوتية',
  navAdhkar: 'الأذكار والأدعية',
  navLibrary: 'المكتبة الإسلامية',
  navTasbeehAudio: 'التسبيح الصوتي',
  navPrayer: 'مواقيت الصلاة والأذان',
  navCalendar: 'التقويم الإسلامي',
  navTv: 'وضع التلفاز',
  navSettings: 'إعدادات التطبيق',
  navAdmin: 'لوحة الإدارة',
  prayerTimesTitle: 'مواقيت الصلاة',
  nextPrayer: 'الصلاة القادمة',
  iqamahIn: 'الإقامة بعد',
  ayahOfTheDay: 'آية اليوم',
  readInMushaf: 'قراءة الآية في المصحف',
  holyQuran: 'القرآن الكريم',
  readFullQuran: 'اقرأ القرآن الكريم كاملاً بالتشكيل',
  startReading: 'بدء القراءة',
  morningAdhkar: 'أذكار الصباح',
  eveningAdhkar: 'أذكار المساء',
  nightAdhkar: 'أذكار النوم',
  daytimeAdhkar: 'الأذكار والأدعية',
  viewMore: 'عرض المزيد',
  selectedMuezzin: 'المؤذن المختار',
  previewListen: 'استماع تجريبي',
  recitationsSub: 'مجموعة من القراء المعتمدين',
  adhkarLibrary: 'مكتبة الأذكار',
  adhkarLibrarySub: 'أذكار صحيحة وموثقة',
  tasbeehAudioSub: 'تلاوة صوتية بأصوات رجالية',
  islamicCalendarSub: 'التاريخ الهجري والمناسبات',
  rotatingEvery20s: 'يتغير تلقائياً كل 20 ثانية حسب وقتك المحلي',
  currentDhikr: 'الذكر الحالي',
  quranicSupplications: 'أدعية قرآنية',
  offlineReady: 'يعمل بدون إنترنت',
  onlineMode: 'متصل بالإنترنت',
  installApp: 'تثبيت التطبيق',
  prayers: {fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء'},
  sunrise: 'الشروق',
  searchPlaceholder: 'ابحث هنا...',
  favorites: 'المفضلة',
  all: 'الكل',
  maleVoicesOnlyNote: 'أصوات رجالية فقط',
  audioPlaybackOnlyNote: 'استماع صوتي فقط بدون عداد رقمي',
  play: 'تشغيل',
  pause: 'إيقاف مؤقت',
  listen: 'استماع',
  downloadOffline: 'حفظ بدون نت',
  savedOffline: '✓ محفوظة بدون نت',
  changeMuezzin: 'تغيير المؤذن',
  fixedMuezzinNote: 'يُعتمد صوت المؤذن المختار للصلوات الخمس حتى تغييره يدوياً',
};

const EN_LABELS: UILabels = {
  appName: 'HISN AL-WAQT',
  appSubtitle: 'Your Complete Islamic Companion',
  navDashboard: 'Home',
  navQuran: 'Holy Quran',
  navRecitations: 'Recitations',
  navAdhkar: 'Adhkar & Duas',
  navLibrary: 'Islamic Library',
  navTasbeehAudio: 'Tasbeeh Audio',
  navPrayer: 'Prayer & Adhan',
  navCalendar: 'Islamic Calendar',
  navTv: 'Smart TV Mode',
  navSettings: 'Settings',
  navAdmin: 'Admin Console',
  prayerTimesTitle: 'Prayer Times',
  nextPrayer: 'Next Prayer',
  iqamahIn: 'Iqamah in',
  ayahOfTheDay: 'Ayah of the Day',
  readInMushaf: 'Read in Mushaf',
  holyQuran: 'Holy Quran',
  readFullQuran: 'Read the complete Holy Quran offline',
  startReading: 'Start Reading',
  morningAdhkar: 'Morning Adhkar',
  eveningAdhkar: 'Evening Adhkar',
  nightAdhkar: 'Sleeping Adhkar',
  daytimeAdhkar: 'Daily Adhkar',
  viewMore: 'View More',
  selectedMuezzin: 'Selected Muezzin',
  previewListen: 'Preview Voice',
  recitationsSub: 'Verified Quran reciters & offline cache',
  adhkarLibrary: 'Adhkar Library',
  adhkarLibrarySub: 'Authenticated daily supplications',
  tasbeehAudioSub: 'Male-voice audio playback only',
  islamicCalendarSub: 'Hijri calendar & Islamic occasions',
  rotatingEvery20s: 'Rotates every 20 seconds by local time',
  currentDhikr: 'Current Dhikr',
  quranicSupplications: 'Quranic Supplications',
  offlineReady: 'Offline Ready',
  onlineMode: 'Online',
  installApp: 'Install App',
  prayers: {fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha'},
  sunrise: 'Sunrise',
  searchPlaceholder: 'Search...',
  favorites: 'Favorites',
  all: 'All',
  maleVoicesOnlyNote: 'Male voices only',
  audioPlaybackOnlyNote: 'Audio playback only',
  play: 'Play',
  pause: 'Pause',
  listen: 'Listen',
  downloadOffline: 'Save Offline',
  savedOffline: '✓ Saved Offline',
  changeMuezzin: 'Change Muezzin',
  fixedMuezzinNote: 'This selected voice applies to all 5 daily prayers until you manually change it.',
};

const PARTIAL_TRANSLATIONS: Record<LanguageCode, Partial<UILabels>> = {
  ar: AR_LABELS,
  en: EN_LABELS,
  tr: {
    appName: 'HISN AL-WAQT',
    appSubtitle: 'Eksiksiz İslami Yol Arkadaşınız',
    navDashboard: 'Ana Sayfa',
    navQuran: 'Kur’an-ı Kerim',
    navRecitations: 'Tilavetler',
    navAdhkar: 'Zikir ve Dualar',
    navLibrary: 'İslami Kütüphane',
    navTasbeehAudio: 'Sesli Tesbih',
    navPrayer: 'Namaz Vakitleri ve Ezan',
    navCalendar: 'Hicri Takvim',
    navTv: 'TV Modu',
    navSettings: 'Ayarlar',
    navAdmin: 'Yönetim Paneli',
    prayerTimesTitle: 'Namaz Vakitleri',
    nextPrayer: 'Sıradaki Namaz',
    iqamahIn: 'Kamete Kalan',
    ayahOfTheDay: 'Günün Ayeti',
    readInMushaf: 'Mushaf’ta Oku',
    holyQuran: 'Kur’an-ı Kerim',
    readFullQuran: 'Kur’an-ı Kerim’i çevrimdışı okuyun',
    startReading: 'Okumaya Başla',
    morningAdhkar: 'Sabah Zikirleri',
    eveningAdhkar: 'Akşam Zikirleri',
    nightAdhkar: 'Uyku Zikirleri',
    daytimeAdhkar: 'Günlük Zikirler',
    viewMore: 'Daha Fazla',
    selectedMuezzin: 'Seçili Müezzin',
    previewListen: 'Sesi Dinle',
    recitationsSub: 'Güvenilir Kur’an okuyucuları ve çevrimdışı kayıt',
    adhkarLibrary: 'Zikir Kütüphanesi',
    adhkarLibrarySub: 'Sahih günlük zikir ve dualar',
    tasbeehAudioSub: 'Sadece erkek sesli tesbih dinleme',
    islamicCalendarSub: 'Hicri takvim ve mübarek günler',
    rotatingEvery20s: 'Yerel saate göre her 20 saniyede değişir',
    currentDhikr: 'Güncel Zikir',
    quranicSupplications: 'Kur’an Duaları',
    offlineReady: 'Çevrimdışı Hazır',
    onlineMode: 'Çevrimiçi',
    installApp: 'Uygulamayı Yükle',
    prayers: {fajr: 'İmsak/Sabah', dhuhr: 'Öğle', asr: 'İkindi', maghrib: 'Akşam', isha: 'Yatsı'},
    sunrise: 'Güneş',
    searchPlaceholder: 'Ara...',
    favorites: 'Favoriler',
    all: 'Tümü',
    maleVoicesOnlyNote: 'Sadece erkek sesleri',
    audioPlaybackOnlyNote: 'Sadece sesli dinleme',
    play: 'Oynat',
    pause: 'Duraklat',
    listen: 'Dinle',
    downloadOffline: 'Çevrimdışı Kaydet',
    savedOffline: '✓ Çevrimdışı Kaydedildi',
    changeMuezzin: 'Müezzin Değiştir',
    fixedMuezzinNote: 'Seçili müezzin sesi siz değiştirene kadar beş vakit için kullanılır.',
  },
  id: {
    appSubtitle: 'Pendamping Islami Lengkap Anda',
    navDashboard: 'Beranda',
    navQuran: 'Al-Quran',
    navRecitations: 'Tilawah Audio',
    navAdhkar: 'Dzikir & Doa',
    navTasbeehAudio: 'Audio Tasbih',
    navPrayer: 'Waktu Shalat',
    navCalendar: 'Kalender Hijriah',
    navTv: 'Mode TV',
    navSettings: 'Pengaturan',
    prayerTimesTitle: 'Waktu Shalat',
    nextPrayer: 'Shalat Berikutnya',
    ayahOfTheDay: 'Ayat Hari Ini',
    holyQuran: 'Al-Quran Al-Karim',
    startReading: 'Mulai Membaca',
    selectedMuezzin: 'Muadzin Terpilih',
    prayers: {fajr: 'Subuh', dhuhr: 'Dzuhur', asr: 'Ashar', maghrib: 'Maghrib', isha: 'Isya'},
  },
  hi: {
    appSubtitle: 'आपका संपूर्ण इस्लामी साथी',
    navDashboard: 'मुख्य पृष्ठ',
    navQuran: 'पवित्र क़ुरआन',
    navRecitations: 'तिलावत',
    navAdhkar: 'अज़कार व दुआएँ',
    navTasbeehAudio: 'तस्बीह ऑडियो',
    navPrayer: 'नमाज़ का समय',
    navCalendar: 'इस्लामी कैलेंडर',
    navTv: 'टीवी मोड',
    navSettings: 'सेटिंग्स',
    prayerTimesTitle: 'नमाज़ के समय',
    nextPrayer: 'अगली नमाज़',
    ayahOfTheDay: 'आज की आयत',
    prayers: {fajr: 'फज्र', dhuhr: 'ज़ुहर', asr: 'अस्र', maghrib: 'मग़रिब', isha: 'ईशा'},
  },
  ur: {
    appName: 'حصن الوقت',
    appSubtitle: 'آپ کا مکمل اسلامی رفیق',
    navDashboard: 'صفحہ اول',
    navQuran: 'قرآنِ کریم',
    navRecitations: 'تلاوتِ قرآن',
    navAdhkar: 'اذکار و دعائیں',
    navTasbeehAudio: 'تسبیح آڈیو',
    navPrayer: 'اوقاتِ نماز',
    navCalendar: 'اسلامی تقویم',
    navTv: 'ٹی وی موڈ',
    navSettings: 'ترتیبات',
    prayerTimesTitle: 'اوقاتِ نماز',
    nextPrayer: 'اگلی نماز',
    ayahOfTheDay: 'آج کی آیت',
    selectedMuezzin: 'منتخب مؤذن',
    prayers: {fajr: 'فجر', dhuhr: 'ظہر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء'},
  },
  am: {
    appSubtitle: 'ሙሉ ኢስላማዊ ጓደኛዎ',
    navDashboard: 'መነሻ',
    navQuran: 'ቅዱስ ቁርኣን',
    navRecitations: 'ቲላዋ',
    navAdhkar: 'አዝካር እና ዱዓ',
    navTasbeehAudio: 'ተስቢህ ድምፅ',
    navPrayer: 'የሶላት ጊዜያት',
    navCalendar: 'ሂጅሪ ቀን መቁጠሪያ',
    navTv: 'ቲቪ ሁነታ',
    navSettings: 'ቅንብሮች',
    prayerTimesTitle: 'የሶላት ጊዜያት',
    nextPrayer: 'ቀጣይ ሶላት',
    ayahOfTheDay: 'የዕለቱ አንቀጽ',
    prayers: {fajr: 'ፈጅር', dhuhr: 'ዙህር', asr: 'አስር', maghrib: 'መግሪብ', isha: 'ኢሻ'},
  },
  ps: {
    appName: 'حصن الوقت',
    appSubtitle: 'ستاسو بشپړ اسلامي ملګری',
    navDashboard: 'کور پاڼه',
    navQuran: 'قرآن کریم',
    navRecitations: 'تلاوتونه',
    navAdhkar: 'اذکار او دعاګانې',
    navTasbeehAudio: 'غږیز تسبیح',
    navPrayer: 'د لمانځه وختونه',
    navCalendar: 'اسلامي جنتري',
    navTv: 'ټلویزیون بڼه',
    navSettings: 'تنظیمات',
    prayerTimesTitle: 'د لمانځه وختونه',
    nextPrayer: 'راتلونکی لمونځ',
    ayahOfTheDay: 'د نن ورځې آیت',
    prayers: {fajr: 'سهار', dhuhr: 'ماسپښین', asr: 'مازدیګر', maghrib: 'ماښام', isha: 'ماخستن'},
  },
  prs: {
    appName: 'حصن الوقت',
    appSubtitle: 'همراه کامل اسلامی شما',
    navDashboard: 'صفحه اصلی',
    navQuran: 'قرآن کریم',
    navRecitations: 'تلاوت‌ها',
    navAdhkar: 'اذکار و دعاها',
    navTasbeehAudio: 'تسبیح صوتی',
    navPrayer: 'اوقات نماز',
    navCalendar: 'تقویم اسلامی',
    navTv: 'حالت تلویزیون',
    navSettings: 'تنظیمات',
    prayerTimesTitle: 'اوقات نماز',
    nextPrayer: 'نماز بعدی',
    ayahOfTheDay: 'آیه امروز',
    prayers: {fajr: 'فجر', dhuhr: 'ظهر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء'},
  },
  bn: {
    appSubtitle: 'আপনার সম্পূর্ণ ইসলামিক সঙ্গী',
    navDashboard: 'হোম',
    navQuran: 'পবিত্র কুরআন',
    navRecitations: 'তিলাওয়াত',
    navAdhkar: 'যিকির ও দুআ',
    navTasbeehAudio: 'তাসবীহ অডিও',
    navPrayer: 'নামাজের সময়সূচি',
    navCalendar: 'হিজরি ক্যালেন্ডার',
    navTv: 'টিভি মোড',
    navSettings: 'সেটিংস',
    prayerTimesTitle: 'নামাজের সময়সূচি',
    nextPrayer: 'পরবর্তী নামাজ',
    ayahOfTheDay: 'আজকের আয়াত',
    prayers: {fajr: 'ফজর', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা'},
  },
};

export function getLabels(lang: LanguageCode): UILabels {
  if (lang === 'ar') return AR_LABELS;
  return {
    ...EN_LABELS,
    ...PARTIAL_TRANSLATIONS[lang],
    prayers: {
      ...EN_LABELS.prayers,
      ...(PARTIAL_TRANSLATIONS[lang]?.prayers || {}),
    },
  };
}
