import { BarChart3, Bell, CalendarCheck, Gauge, Inbox, MapPinned, Package, Settings, Trophy, UserCog, Users, ClipboardList } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Seo } from '../../components/Seo';

const LINKS = [
  { to: '/admin', label: 'Overview', Icon: Gauge, end: true },
  { to: '/admin/leads', label: 'Leads', Icon: ClipboardList },
  { to: '/admin/bookings', label: 'WiFi test bookings', Icon: CalendarCheck },
  { to: '/admin/customers', label: 'Customers', Icon: Users },
  { to: '/admin/referrals', label: 'Referral analytics', Icon: Trophy },
  { to: '/admin/messages', label: 'Messages', Icon: Inbox },
  { to: '/admin/packages', label: 'Packages', Icon: Package },
  { to: '/admin/areas', label: 'Service areas', Icon: MapPinned },
  { to: '/admin/settings', label: 'Settings', Icon: Settings },
  { to: '/admin/team', label: 'Team & admins', Icon: UserCog },
  { to: '/admin/notifications', label: 'Notifications', Icon: Bell },
];

export default function AdminLayout() {
  return (
    <>
      <Seo title="Admin" noindex />
      <AppShell title="Admin" links={LINKS} footer={<p className="flex items-center gap-2 px-3 pb-2 text-xs text-slate-500"><BarChart3 className="size-3.5" /> Administrator</p>} />
    </>
  );
}
