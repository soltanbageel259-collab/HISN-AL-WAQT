import type {AppBackgroundId} from '../types';

export type BackgroundCategory = 'photo' | 'art';

export interface AppBackgroundOption {
  id: AppBackgroundId;
  category: BackgroundCategory;
  labelAr: string;
  labelEn: string;
  img: string;
}

export const APP_BACKGROUNDS: AppBackgroundOption[] = [
  // --- 12 Curated Islamic Sanctuary & Scenic Photographs ---
  {
    id: 'makkah',
    category: 'photo',
    labelAr: 'الحرم المكي',
    labelEn: 'Masjid al-Haram',
    img: '/src/assets/images/makkah_haram_banner_1797345409250.jpg',
  },
  {
    id: 'madinah',
    category: 'photo',
    labelAr: 'المسجد النبوي',
    labelEn: 'Masjid an-Nabawi',
    img: '/src/assets/images/madinah_prophetic_mosque_1797345409065.jpg',
  },
  {
    id: 'aqsa',
    category: 'photo',
    labelAr: 'المسجد الأقصى',
    labelEn: 'Al-Aqsa Mosque',
    img: '/src/assets/images/al_aqsa_sunrise_1798451924076.jpg',
  },
  {
    id: 'nabawi_umbrellas',
    category: 'photo',
    labelAr: 'مظلات المسجد النبوي',
    labelEn: 'Nabawi Umbrellas',
    img: '/src/assets/images/nabawi_white_umbrellas_1798451923634.jpg',
  },
  {
    id: 'mosque_night_reflection',
    category: 'photo',
    labelAr: 'ليل المسجد الجامع',
    labelEn: 'Grand Mosque Night',
    img: '/src/assets/images/mosque_night_reflection_1798451925767.jpg',
  },
  {
    id: 'andalusian_courtyard',
    category: 'photo',
    labelAr: 'الفناء الأندلسي',
    labelEn: 'Andalusian Courtyard',
    img: '/src/assets/images/andalusian_mosque_courtyard_1798451925942.jpg',
  },
  {
    id: 'meadow',
    category: 'photo',
    labelAr: 'إشراقة الفجر',
    labelEn: 'Morning Meadow',
    img: '/src/assets/images/adhkar_morning_meadow_1797345410160.jpg',
  },
  {
    id: 'archway',
    category: 'photo',
    labelAr: 'رحاب المسجد',
    labelEn: 'Mosque Courtyard',
    img: '/src/assets/images/islamic_archway_dusk_1797345410874.jpg',
  },
  {
    id: 'desert_dawn',
    category: 'photo',
    labelAr: 'فجر الصحراء',
    labelEn: 'Desert Dawn',
    img: '/src/assets/images/serene_desert_dawn_1798451924295.jpg',
  },
  {
    id: 'golden_lanterns',
    category: 'photo',
    labelAr: 'فوانيس السكينة',
    labelEn: 'Golden Lanterns',
    img: '/src/assets/images/golden_islamic_lanterns_1798451925448.jpg',
  },
  {
    id: 'emerald_lattice',
    category: 'photo',
    labelAr: 'زخرفة زمردية',
    labelEn: 'Emerald Lattice',
    img: '/src/assets/images/hisn_brand_emblem_1797345412491.jpg',
  },
  {
    id: 'night_sanctuary',
    category: 'photo',
    labelAr: 'سكينة الليل',
    labelEn: 'Night Sanctuary',
    img: '/src/assets/images/quran_rehal_featured_1797345408516.jpg',
  },

  // --- 12 Bespoke 4K-Crisp Islamic Geometric & Atmospheric SVG Wallpapers ---
  {
    id: 'emerald_mihrab',
    category: 'art',
    labelAr: 'المحراب الزمردي',
    labelEn: 'Emerald Mihrab',
    img: '/wallpapers/emerald_mihrab.svg',
  },
  {
    id: 'royal_navy_stars',
    category: 'art',
    labelAr: 'سماء التهجد',
    labelEn: 'Tahajjud Sky',
    img: '/wallpapers/royal_navy_stars.svg',
  },
  {
    id: 'ivory_parchment',
    category: 'art',
    labelAr: 'عاجي كلاسيكي',
    labelEn: 'Classic Ivory',
    img: '/wallpapers/ivory_parchment.svg',
  },
  {
    id: 'gold_arabesque',
    category: 'art',
    labelAr: 'الزخرفة الذهبية',
    labelEn: 'Gold Arabesque',
    img: '/wallpapers/gold_arabesque.svg',
  },
  {
    id: 'dawn_horizon',
    category: 'art',
    labelAr: 'أفق الصبح',
    labelEn: 'Fajr Horizon',
    img: '/wallpapers/dawn_horizon.svg',
  },
  {
    id: 'maghrib_amber',
    category: 'art',
    labelAr: 'شفق المغرب',
    labelEn: 'Maghrib Amber',
    img: '/wallpapers/maghrib_amber.svg',
  },
  {
    id: 'turquoise_dome',
    category: 'art',
    labelAr: 'القبة الفيروزية',
    labelEn: 'Turquoise Dome',
    img: '/wallpapers/turquoise_dome.svg',
  },
  {
    id: 'obsidian_gold',
    category: 'art',
    labelAr: 'الليل الملكي',
    labelEn: 'Royal Obsidian',
    img: '/wallpapers/obsidian_gold.svg',
  },
  {
    id: 'olive_sanctuary',
    category: 'art',
    labelAr: 'سكون الزيتون',
    labelEn: 'Olive Sanctuary',
    img: '/wallpapers/olive_sanctuary.svg',
  },
  {
    id: 'cedar_manuscript',
    category: 'art',
    labelAr: 'سكينة المصحف',
    labelEn: 'Manuscript Cedar',
    img: '/wallpapers/cedar_manuscript.svg',
  },
  {
    id: 'silver_moon',
    category: 'art',
    labelAr: 'نور القمر',
    labelEn: 'Silver Moon',
    img: '/wallpapers/silver_moon.svg',
  },
  {
    id: 'pearl_marble',
    category: 'art',
    labelAr: 'رخام الحرم',
    labelEn: 'Pearl Marble',
    img: '/wallpapers/pearl_marble.svg',
  },
];

export function getAppBackground(id?: AppBackgroundId): AppBackgroundOption {
  return APP_BACKGROUNDS.find((bg) => bg.id === id) || APP_BACKGROUNDS[0];
}
