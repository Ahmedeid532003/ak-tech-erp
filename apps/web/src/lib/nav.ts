import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Boxes,
  Calculator,
  Landmark,
  LayoutDashboard,
  LineChart,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  Undo2,
  Users,
  UserRoundCog,
  Wallet,
  Warehouse,
} from 'lucide-react';

export type AppRole = 'ADMIN' | 'ACCOUNTANT' | 'WAREHOUSE' | 'SALES';

export type NavItem = {
  to: string;
  label: string;
  page: string;
  icon: LucideIcon;
  end?: boolean;
  keywords: string;
  roles?: AppRole[];
  /** حرف الاختصار مع Ctrl */
  shortcut?: string;
};

export type Zone = 'home' | 'stock' | 'parties' | 'ops' | 'finance' | 'system';

export type NavGroup = {
  label: string;
  /** لون القسم في الواجهة */
  zone: Zone;
  items: NavItem[];
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'مدير النظام',
  ACCOUNTANT: 'محاسب',
  WAREHOUSE: 'أمين مخزن',
  SALES: 'مبيعات',
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'نظرة عامة',
    zone: 'home',
    items: [
      { to: '/', label: 'لوحة التحكم', page: 'dashboard', icon: LayoutDashboard, end: true, keywords: 'dashboard رئيسية', shortcut: 'D' },
    ],
  },
  {
    label: 'المخزون',
    zone: 'stock',
    items: [
      { to: '/warehouses', label: 'المخازن', page: 'warehouses', icon: Warehouse, keywords: 'مخزن warehouse', shortcut: 'W' },
      { to: '/products', label: 'الأصناف', page: 'products', icon: Package, keywords: 'صنف منتج product استيراد import', shortcut: 'P' },
      { to: '/stock', label: 'المخزون', page: 'stock', icon: Boxes, keywords: 'رصيد حركة stock', shortcut: 'N' },
    ],
  },
  {
    label: 'الأطراف',
    zone: 'parties',
    items: [
      { to: '/suppliers', label: 'الموردين', page: 'suppliers', icon: Truck, keywords: 'مورد supplier', shortcut: 'U' },
      { to: '/customers', label: 'العملاء', page: 'customers', icon: Users, keywords: 'عميل customer', shortcut: 'C' },
    ],
  },
  {
    label: 'العمليات',
    zone: 'ops',
    items: [
      { to: '/sales', label: 'المبيعات', page: 'sales', icon: ShoppingCart, keywords: 'فاتورة بيع sales', shortcut: 'S' },
      { to: '/purchases', label: 'المشتريات', page: 'purchases', icon: ShoppingBag, keywords: 'فاتورة شراء purchase', shortcut: 'B' },
      { to: '/returns', label: 'المرتجعات', page: 'returns', icon: Undo2, keywords: 'مرتجع return', shortcut: 'R' },
      { to: '/cash', label: 'الخزنة', page: 'cash', icon: Wallet, keywords: 'نقدي خزنة cash', shortcut: 'H' },
    ],
  },
  {
    label: 'المالية',
    zone: 'finance',
    items: [
      { to: '/finance', label: 'المالية', page: 'finance', icon: Landmark, keywords: 'مصروف شيك', shortcut: 'F' },
      { to: '/accounting', label: 'الحسابات', page: 'accounting', icon: Calculator, keywords: 'حسابات accounting قيود ميزان', shortcut: 'A' },
      { to: '/hr', label: 'الموارد البشرية', page: 'hr', icon: UserRoundCog, keywords: 'موظفين مرتبات حضور إجازات hr', shortcut: 'E' },
      { to: '/reports', label: 'التقارير', page: 'reports', icon: BarChart3, keywords: 'تقرير report', shortcut: 'T' },
      { to: '/analytics', label: 'التحليلات', page: 'analytics', icon: LineChart, keywords: 'تحليل analytics نمو', shortcut: 'L' },
      { to: '/insights', label: 'التنبيهات', page: 'insights', icon: Sparkles, keywords: 'تنبيه صلاحية نقص', shortcut: 'I' },
    ],
  },
  {
    label: 'النظام',
    zone: 'system',
    items: [
      { to: '/audit', label: 'سجل العمليات', page: 'audit', icon: ScrollText, keywords: 'audit سجل', roles: ['ADMIN'], shortcut: 'Q' },
      { to: '/settings', label: 'الإعدادات', page: 'settings', icon: Settings, keywords: 'إعداد مستخدم نسخ', shortcut: 'O' },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function canAccess(role: string | undefined, roles?: AppRole[]) {
  if (!roles?.length) return true;
  if (role === 'ADMIN') return true;
  return !!role && roles.includes(role as AppRole);
}

export const QUICK_ACTIONS: { to: string; label: string; page: string; roles?: AppRole[] }[] = [
  { to: '/sales', label: 'فاتورة مبيعات', page: 'sales', roles: ['ADMIN', 'SALES', 'ACCOUNTANT'] },
  { to: '/purchases', label: 'فاتورة مشتريات', page: 'purchases', roles: ['ADMIN', 'ACCOUNTANT', 'WAREHOUSE'] },
  { to: '/products', label: 'الأصناف', page: 'products' },
  { to: '/stock', label: 'المخزون', page: 'stock' },
  { to: '/cash', label: 'حركة خزنة', page: 'cash', roles: ['ADMIN', 'ACCOUNTANT'] },
  { to: '/accounting', label: 'الحسابات', page: 'accounting', roles: ['ADMIN', 'ACCOUNTANT'] },
  { to: '/reports', label: 'التقارير', page: 'reports' },
];
