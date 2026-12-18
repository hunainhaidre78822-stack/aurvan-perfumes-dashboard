import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { getErrorMessage, isSupabaseConfigured } from '../lib/supabase';
import { Spinner } from '../components/common/StateBlocks';

const FEATURES = [
  { icon: ShieldCheck, title: 'Private, protected access', text: 'Only authorised administrators can view or change store information.' },
  { icon: Sparkles, title: 'Always in sync', text: 'Products, promotions, stock and orders update together with the customer storefront.' },
  { icon: LockKeyhole, title: 'Order emails included', text: 'Customers receive confirmation and delivery emails automatically as orders progress.' },
];

export default function Login() {
  const { session, isAdmin, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    document.title = 'Admin sign in — Aurvans Perfumes';
    return () => {
      document.title = 'Aurvans Perfumes — Admin Dashboard';
    };
  }, []);

  if (session && isAdmin) {
    return <Navigate to={from === '/login' ? '/dashboard' : from} replace />;
  }

  const validate = () => {
    const next = {};
    if (!email.trim()) next.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate(from === '/login' ? '/dashboard' : from, { replace: true });
    } catch (error) {
      const message = getErrorMessage(error, 'Unable to sign in. Please try again.');
      setFormError(/invalid login credentials/i.test(message) ? 'Incorrect email or password. Please try again.' : message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-shell">
      <section className="login-brand" aria-label="Aurvans Perfumes admin">
        <div className="relative z-10 flex items-center gap-3.5">
          <img src="/images/favicon.png" alt="" className="h-12 w-12 rounded-xl object-cover" />
          <div>
            <p className="font-display text-[25px] font-semibold leading-none tracking-[0.22em] text-white">AUREVAN</p>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.3em] text-[var(--gold)]">Fragrance · Admin</p>
          </div>
        </div>

        <div className="relative z-10 my-12 max-w-[500px]">
          <span className="eyebrow !text-[var(--gold)]">PRIVATE WORKSPACE</span>
          <h1 className="mt-4 font-display text-[clamp(42px,5vw,64px)] font-medium leading-[0.96] tracking-[-0.02em] text-[#f7f2e8]">
            A quiet console for a <em className="font-normal text-[var(--gold)]">considered</em> fragrance house.
          </h1>
          <p className="mt-5 max-w-[410px] text-[13.5px] leading-relaxed text-white/55">
            Manage orders, the live catalogue, promotions and customers from one refined workspace connected to your storefront.
          </p>
        </div>

        <div className="login-brand-features relative z-10 max-w-[500px]">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div className="login-feature" key={title}>
              <span className="login-feature-icon"><Icon size={16} strokeWidth={1.6} /></span>
              <div>
                <p className="text-[12.5px] font-semibold text-[#f1ece1]">{title}</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/45">{text}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="relative z-10 mt-8 text-[10px] uppercase tracking-[0.18em] text-white/30">© 2026 Aurvans Perfumes · Admin</p>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <span className="eyebrow">ADMIN ACCESS</span>
          <h2 className="mt-3 font-display text-[46px] font-semibold leading-none tracking-[-0.02em] text-[var(--ink)]">Welcome back.</h2>
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--muted)]">
            Sign in with your authorised admin email and password.
          </p>

          {!isSupabaseConfigured && (
            <div className="mt-6 rounded-xl border border-[#f3cbc7] bg-[var(--danger-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--danger)]" role="alert">
              The dashboard is not connected yet. Please contact your website administrator to finish setting up secure access.
            </div>
          )}

          {formError && (
            <div className="mt-6 rounded-xl border border-[#f3cbc7] bg-[var(--danger-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--danger)]" role="alert">
              {formError}
            </div>
          )}

          {session && !isAdmin && !formError && (
            <div className="mt-6 rounded-xl border border-[#f4dcc2] bg-[var(--warning-bg)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--warning)]">
              This saved sign-in is not an administrator account. Please sign in with an administrator email to continue.
            </div>
          )}

          <form className="mt-7 grid gap-5" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label className="label" htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="admin@aurevanfragrance.com"
                className={`input ${errors.email ? 'has-error' : ''}`}
                value={email}
                onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: undefined })); setFormError(''); }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
              {errors.email && <span className="field-error" id="login-email-error">{errors.email}</span>}
            </div>

            <div className="field">
              <label className="label" htmlFor="login-password">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={`input pr-11 ${errors.password ? 'has-error' : ''}`}
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: undefined })); setFormError(''); }}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'login-password-error' : undefined}
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--ivory)] hover:text-[var(--ink)]"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <span className="field-error" id="login-password-error">{errors.password}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-lg mt-1 w-full" disabled={submitting || !isSupabaseConfigured}>
              {submitting ? <Spinner size={15} /> : null}
              {submitting ? 'Signing in…' : 'Sign in to dashboard'}
              {!submitting && <ArrowRight size={15} />}
            </button>
          </form>

        </div>
      </section>
    </div>
  );
}
