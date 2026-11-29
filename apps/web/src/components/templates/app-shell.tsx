import { Link, useRouterState } from '@tanstack/react-router';
import { EllipsisIcon, InfoIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';

const linkBase =
  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50';

function SampleDataNotice() {
  return (
    <div className="flex items-center gap-2 bg-warning px-4 py-2 text-xs text-warning-foreground">
      <InfoIcon className="size-4 shrink-0" aria-hidden="true" />
      <p>
        Sample data for design review. Set lists, codes and rarities are illustrative, and no prices
        are shown.
      </p>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [moreOpen, setMoreOpen] = useState(false);
  const secondary = NAV_ITEMS.filter((i) => !i.primaryOnMobile);
  const secondaryActive = secondary.some((i) => pathname.startsWith(i.to));

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <SampleDataNotice />
      <div className="flex flex-1">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r p-4 md:flex">
          <Link to="/collections" className="px-3 text-base font-semibold tracking-tight">
            Duel Collection
          </Link>
          <nav aria-label="Main" className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={linkBase}
                activeProps={{ className: 'bg-secondary', 'aria-current': 'page' }}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
        </aside>

        <main id="main" className="min-w-0 flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-10">
          <div className="mx-auto flex max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV_ITEMS.filter((i) => i.primaryOnMobile).map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            activeProps={{ className: 'text-foreground font-semibold', 'aria-current': 'page' }}
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            'flex flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            secondaryActive && 'font-semibold text-foreground',
          )}
        >
          <EllipsisIcon className="size-5" aria-hidden="true" />
          More
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle className="text-lg font-semibold">More</SheetTitle>
          <nav aria-label="More" className="flex flex-col gap-1">
            {secondary.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className={linkBase} onClick={() => setMoreOpen(false)}>
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
