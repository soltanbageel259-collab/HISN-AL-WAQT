import React from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  HeartHandshake,
  Home,
  Library,
  Settings,
  ShieldCheck,
  Tv,
  Volume2,
} from 'lucide-react';
import type {AppTab} from '../types';
import type {UILabels} from '../utils/i18n';
import {PWAInstallButton} from './PWAInstallButton';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  labels: UILabels;
}

export const Sidebar: React.FC<SidebarProps> = ({activeTab, onSelectTab, labels}) => {
  const navItems: {id: AppTab; label: string; icon: React.ReactNode}[] = [
    {id: 'dashboard', label: labels.navDashboard, icon: <Home className="w-4 h-4 shrink-0" />},
    {id: 'quran', label: labels.navQuran, icon: <BookOpen className="w-4 h-4 shrink-0" />},
    {id: 'adhkar', label: labels.navAdhkar, icon: <HeartHandshake className="w-4 h-4 shrink-0" />},
    {id: 'library', label: labels.navLibrary, icon: <Library className="w-4 h-4 shrink-0" />},
    {id: 'tasbeeh_audio', label: labels.navTasbeehAudio, icon: <Volume2 className="w-4 h-4 shrink-0" />},
    {id: 'prayer', label: labels.navPrayer, icon: <Clock className="w-4 h-4 shrink-0" />},
    {id: 'calendar', label: labels.navCalendar, icon: <Calendar className="w-4 h-4 shrink-0" />},
    {id: 'tv', label: labels.navTv, icon: <Tv className="w-4 h-4 shrink-0" />},
    {id: 'settings', label: labels.navSettings, icon: <Settings className="w-4 h-4 shrink-0" />},
    {id: 'admin', label: labels.navAdmin, icon: <ShieldCheck className="w-4 h-4 shrink-0" />},
  ];

  const isArNav = labels.navDashboard === 'الرئيسية';
  const mobileTabs: {id: AppTab; label: string; icon: React.ReactNode}[] = [
    {id: 'dashboard', label: isArNav ? 'الرئيسية' : 'Home', icon: <Home className="w-5 h-5" />},
    {id: 'quran', label: isArNav ? 'القرآن' : 'Quran', icon: <BookOpen className="w-5 h-5" />},
    {id: 'adhkar', label: isArNav ? 'الأذكار' : 'Adhkar', icon: <HeartHandshake className="w-5 h-5" />},
    {id: 'prayer', label: isArNav ? 'المواقيت' : 'Prayer', icon: <Clock className="w-5 h-5" />},
    {id: 'settings', label: isArNav ? 'الإعدادات' : 'Settings', icon: <Settings className="w-5 h-5" />},
  ];

  return (
    <>
      {/* Desktop / Tablet Landscape Sidebar */}
      <aside
        aria-label={labels.appName}
        className="hidden lg:flex flex-col lg:w-56 xl:w-64 2xl:w-72 shrink-0 bg-[#0D3B2E] text-[#FBF8F1] border-e border-[#D4AF37]/20 min-h-dvh sticky top-0 h-dvh select-none"
      >
        <div className="p-5 border-b border-white/10 flex flex-col items-center text-center gap-2.5">
          <img
            src="/src/assets/images/hisn_brand_emblem_1797345412491.jpg"
            alt="HISN AL-WAQT Emblem"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-[#D4AF37]/50 shadow-md"
          />
          <div>
            <div className="font-quran text-2xl font-bold text-[#E5C364] leading-tight">
              حِصْنُ الوَقْت
            </div>
            <div className="text-[11px] tracking-widest text-[#FBF8F1]/80 font-medium">
              HISN AL-WAQT
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E0B857] text-[#0D3B2E] font-bold shadow-sm'
                    : 'text-[#FBF8F1]/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <PWAInstallButton labels={labels} />
          <div className="relative rounded-xl overflow-hidden h-16 border border-[#D4AF37]/20">
            <img
              src="/src/assets/images/madinah_prophetic_mosque_1797345409065.jpg"
              alt="Masjid an-Nabawi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D3B2E] via-[#0D3B2E]/40 to-transparent flex items-end p-2">
              <span className="text-[11px] text-[#E5C364] font-medium truncate">
                {labels.appSubtitle}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Tab Bar (< 10% viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0D3B2E]/98 backdrop-blur-md border-t border-[#D4AF37]/35 grid grid-cols-5 adaptive-safe-bottom-nav"
      >
        {mobileTabs.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-0.5 transition-colors cursor-pointer ${
                isActive ? 'text-[#E5C364] font-bold' : 'text-[#FBF8F1]/80 hover:text-white'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[#E5C364]"
                />
              )}
              {item.icon}
              <span className="text-[11px] leading-tight whitespace-nowrap max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
