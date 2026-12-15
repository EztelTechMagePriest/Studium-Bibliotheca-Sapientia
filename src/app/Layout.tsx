import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { m } from 'motion/react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useOutlet } from 'react-router';
import { useAuth } from '@/app/auth';
import { Button, ButtonLink, cx, IconButton } from '@/components/actions';
import { PageLoading } from '@/components/feedback';
import { Avatar } from '@/components/themed';
import { pageTransition } from '@/lib/motion';

type Theme = 'light' | 'dark';

export function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  const apply = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // private browsing: the choice lasts for this page only
    }
    setTheme(next);
  };
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      icon={
        theme === 'dark' ? (
          <Sun aria-hidden className="size-5" />
        ) : (
          <Moon aria-hidden className="size-5" />
        )
      }
      // cross-fade where View Transitions exist, instant elsewhere and under reduced motion
      onClick={() => (document.startViewTransition ? document.startViewTransition(apply) : apply())}
    />
  );
}

function navLinks(role: string | null | undefined) {
  const links = [{ to: '/courses', label: 'Catalog' }];
  if (role === 'student') links.push({ to: '/study', label: 'My Studies' });
  if (role === 'instructor' || role === 'admin') links.push({ to: '/teach', label: 'Teaching' });
  if (role === 'admin') links.push({ to: '/admin', label: 'Admin' });
  return links;
}

function Header() {
  const { session, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // open on one page only, so navigating closes it
  const [menuPage, setMenuPage] = useState<string | null>(null);
  const menuOpen = menuPage === location.pathname;

  const links = navLinks(profile?.role);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx(
      'rounded-control px-3 py-2 no-underline hover:bg-surface',
      isActive ? 'font-semibold text-text' : 'text-muted',
    );

  const account = session ? (
    <div className="flex items-center gap-2">
      {profile && (
        <Link
          to="/profile"
          className="flex items-center gap-2 text-text no-underline"
          title="Your profile"
        >
          <Avatar name={profile.name} />
          <span className="sr-only md:not-sr-only">{profile.name}</span>
        </Link>
      )}
      <Button
        variant="quiet"
        icon={<LogOut aria-hidden className="size-4" />}
        onClick={async () => {
          await signOut();
          await navigate('/');
        }}
      >
        Sign out
      </Button>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <ButtonLink variant="quiet" to="/login">
        Sign in
      </ButtonLink>
      <ButtonLink to="/signup">Create account</ButtonLink>
    </div>
  );

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1120px] items-center gap-4 px-4 py-2">
        <Link to="/" className="font-display text-h3 font-semibold text-text no-underline">
          Studium
        </Link>
        <nav aria-label="Main" className="hidden flex-1 gap-1 md:flex">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <ThemeSwitch />
          <div className="hidden md:block">{account}</div>
          <IconButton
            className="md:hidden"
            label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            icon={
              menuOpen ? (
                <X aria-hidden className="size-5" />
              ) : (
                <Menu aria-hidden className="size-5" />
              )
            }
            onClick={() => setMenuPage(menuOpen ? null : location.pathname)}
          />
        </div>
      </div>
      {menuOpen && (
        <div
          id="mobile-menu"
          className="flex flex-col gap-2 border-t border-line px-4 py-3 md:hidden"
        >
          <nav aria-label="Main" className="flex flex-col">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          {account}
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-line py-6 text-center text-small text-muted">
      <p>
        <span lang="la" className="font-serif italic">
          Sapere aude
        </span>{' '}
        · Studium Bibliotheca Sapientia
      </p>
    </footer>
  );
}

/**
 * Skip link, header, the page with its transition, footer. After a route change the new page's
 * title gets focus, so screen readers announce it (DESIGN.md section 12).
 */
export function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  // the address focus last moved for: not on first load, and safe when effects run twice
  const focusedFor = useRef(location.pathname);

  useEffect(() => {
    if (focusedFor.current === location.pathname) return;
    focusedFor.current = location.pathname;
    // pages load on demand and fetch their data, so wait (up to 3 s) for the new title to appear
    let tries = 0;
    const id = setInterval(() => {
      const title = document.querySelector<HTMLElement>('main h1');
      if (title || ++tries > 30) {
        clearInterval(id);
        title?.focus();
      }
    }, 100);
    return () => clearInterval(id);
  }, [location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-raised focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <Header />
      {/* at least a screen tall, so content arriving late cannot shift the footer into view */}
      <main id="main" className="mx-auto min-h-dvh w-full max-w-[1120px] flex-1 px-4 py-8">
        <m.div key={location.pathname} {...pageTransition}>
          <Suspense fallback={<PageLoading />}>{outlet}</Suspense>
        </m.div>
      </main>
      <Footer />
    </div>
  );
}
