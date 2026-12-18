import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ExternalLink, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { initials } from '../../utils/format';
import { useToast } from '../common/ToastProvider';
import { Spinner } from '../common/StateBlocks';

function getPageTitle(pathname) {
  if (pathname === '/dashboard' || pathname === '/') return 'Overview';
  if (pathname === '/orders') return 'Orders';
  if (/^\/orders\/[^/]+$/.test(pathname)) return 'Order details';
  if (pathname === '/products') return 'Products';
  if (pathname === '/products/new') return 'Add product';
  if (/^\/products\/[^/]+\/edit$/.test(pathname)) return 'Edit product';
  if (pathname === '/promotions') return 'Promotions';
  if (pathname === '/customers') return 'Customers';
  if (/^\/customers\/[^/]+$/.test(pathname)) return 'Customer profile';
  if (pathname === '/settings') return 'Settings';
  return 'Admin';
}

export default function Topbar({ onMenu }) {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const storefrontUrl = import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5177';
  const title = getPageTitle(location.pathname);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      toast.error(error?.message || 'Could not sign out.');
      setSigningOut(false);
    }
  };

  return (
    <header className="topbar">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" className="menu-trigger btn btn-outline btn-icon" onClick={onMenu} aria-label="Open navigation menu">
          <Menu size={18} />
        </button>
        <div className="min-w-0">
          <p className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)] sm:block">Aurevan Admin</p>
          <p className="truncate font-display text-[22px] font-semibold leading-tight text-[var(--ink)]">{title}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="hidden items-center gap-1.5 rounded-full border border-[var(--line)] bg-white px-3 py-1.5 text-[10.5px] font-medium text-[var(--muted)] md:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#3fa66a]" />
          Live · Store synced
        </span>
        <a href={storefrontUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm hidden lg:inline-flex">
          Storefront <ExternalLink size={13} />
        </a>
        <div className="mx-0.5 hidden h-6 w-px bg-[var(--line)] sm:block" />
        <div className="hidden items-center gap-2 sm:flex">
          <span className="avatar !bg-[var(--ink)] !text-[var(--gold)]">{initials(user?.email)}</span>
          <span className="hidden max-w-[180px] truncate text-xs font-medium text-[var(--ink-soft)] xl:block" title={user?.email}>{user?.email}</span>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={handleSignOut} disabled={signingOut} aria-label="Sign out">
          {signingOut ? <Spinner size={13} /> : <LogOut size={13} />}
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
}
