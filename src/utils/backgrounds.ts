import type {AppSettings} from '../types';

export interface AppBackgroundOption {
  id: AppSettings['backgroundId'];
  labelAr: string;
  labelEn: string;
  img: string;
}

export const APP_BACKGROUNDS: AppBackgroundOption[] = [
  {
    id: 'makkah',
    labelAr: 'الحرم المكي',
    labelEn: 'Masjid al-Haram',
    img: '/src/assets/images/makkah_haram_banner_1797345409250.jpg',
  },
  {
    id: 'madinah',
    labelAr: 'المسجد النبوي',
    labelEn: 'Masjid an-Nabawi',
    img: '/src/assets/images/madinah_prophetic_mosque_1797345409065.jpg',
  },
  {
    id: 'meadow',
    labelAr: 'إشراقة الفجر',
    labelEn: 'Morning Meadow',
    img: '/src/assets/images/adhkar_morning_meadow_1797345410160.jpg',
  },
  {
    id: 'archway',
    labelAr: 'رحاب المسجد',
    labelEn: 'Mosque Courtyard',
    img: '/src/assets/images/islamic_archway_dusk_1797345410874.jpg',
  },
  {
    id: 'emerald_lattice',
    labelAr: 'زخرفة زمردية',
    labelEn: 'Emerald Lattice',
    img: '/src/assets/images/hisn_brand_emblem_1797345412491.jpg',
  },
  {
    id: 'night_sanctuary',
    labelAr: 'سكينة الليل',
    labelEn: 'Night Sanctuary',
    img: '/src/assets/images/quran_rehal_featured_1797345408516.jpg',
  },
];

export function getAppBackground(id?: AppSettings['backgroundId']): AppBackgroundOption {
  return APP_BACKGROUNDS.find((bg) => bg.id === id) || APP_BACKGROUNDS[0];
}
