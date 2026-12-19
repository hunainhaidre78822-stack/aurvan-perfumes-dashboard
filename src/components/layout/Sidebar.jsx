import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ReceiptText,
  Package,
  Tags,
  Megaphone,
  Users,
  Settings,
  LogOut,
  ExternalLink,
  X,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { initials } from '../../utils/format';
import { useToast } from '../common/ToastProvider';
import { Spinner } from '../common/StateBlocks';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [{ to: '/dashboard', label: 'Overview', icon: LayoutDashboard }],
  },
  {
    label: 'Manage',
    items: [
      { to: '/orders', label: 'Orders', icon: ReceiptText },
      { to: '/products', label: 'Products', icon: Package },
      { to: '/categories', label: 'Categories', icon: Tags },
      { to: '/promotions', label: 'Promotions', icon: Megaphone },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

export default function Sidebar({ open, onClose }) {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const storefrontUrl = import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5177';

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
    <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Admin navigation">
      <div className="sidebar-logo">
        <Link to="/dashboard" className="flex items-center gap-3" onClick={onClose}>
          <img src="/images/favicon.png" alt="" className="h-11 w-11 rounded-xl border border-white/10 object-cover" />
          <span>
            <span className="block font-display text-[21px] font-semibold leading-none tracking-[0.2em] text-white">AUREVAN</span>
            <span className="mt-1 block text-[8px] font-bold uppercase tracking-[0.28em] text-[var(--gold)]">Admin Workspace</span>
          </span>
        </Link>
        <button type="button" className="sidebar-close btn btn-icon ml-auto text-white/60 hover:bg-white/10 hover:text-white" onClick={onClose} aria-label="Close menu">
          <X size={17} />
        </button>
      </div>

      <nav className="thin-scroll flex-1 overflow-y-auto pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="sidebar-section-label">{group.label}</p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onClose}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <Icon />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}

        <div className="mt-5 px-3">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11.5px] font-medium text-white/70 transition-colors hover:border-[rgba(198,164,91,0.4)] hover:text-[#f0dcb4]"
          >
            <span>View storefront</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </nav>

      <div className="sidebar-foot">
        <div className="sidebar-user">
          <span className="avatar">{initials(user?.user_metadata?.full_name || user?.email)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold text-white/90" title={user?.email}>{user?.email}</p>
            <p className="text-[9.5px] uppercase tracking-[0.12em] text-[var(--gold)]">Administrator</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            {signingOut ? <Spinner size={15} /> : <LogOut size={15} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
