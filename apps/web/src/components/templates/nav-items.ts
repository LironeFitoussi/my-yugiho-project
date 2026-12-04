import {
  BookOpenIcon,
  CameraIcon,
  ChartLineIcon,
  LayersIcon,
  LibraryIcon,
  NotebookPenIcon,
  SettingsIcon,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  to: '/collections' | '/catalog' | '/scan' | '/openings' | '/decks' | '/valuation' | '/settings';
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar; the rest go under "More". */
  primaryOnMobile: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { to: '/collections', label: 'Collections', icon: LibraryIcon, primaryOnMobile: true },
  { to: '/catalog', label: 'Catalog', icon: BookOpenIcon, primaryOnMobile: true },
  { to: '/scan', label: 'Scan', icon: CameraIcon, primaryOnMobile: true },
  { to: '/openings', label: 'Pack journal', icon: NotebookPenIcon, primaryOnMobile: true },
  { to: '/decks', label: 'Decks', icon: LayersIcon, primaryOnMobile: false },
  { to: '/valuation', label: 'Valuation', icon: ChartLineIcon, primaryOnMobile: false },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, primaryOnMobile: false },
];
