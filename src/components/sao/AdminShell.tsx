"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { navCookie } from "./nav-state";
import { Sidebar, type SidebarAdmin } from "./Sidebar";

/**
 * The signed-in SAO frame. From 1024px the sidebar sits beside the page and can collapse to icons (remembered in
 * a cookie). Below that it is a slide-in menu opened by the ☰ button in the top bar (NavMenuButton) and closed
 * by ×, the backdrop, Escape or following a link.
 */

type Nav = { openMenu: () => void; menuOpen: boolean };
const NavContext = createContext<Nav | null>(null);

export function AdminShell({
  admin,
  signOut,
  initialCollapsed,
  children,
}: {
  admin: SidebarAdmin;
  signOut: () => Promise<void>;
  initialCollapsed: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      document.cookie = navCookie(!c);
      return !c;
    });
  }, []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openMenu = useCallback(() => setMenuOpen(true), []);

  // While the menu is open on a small screen: Escape closes it, and the page behind doesn't scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const nav = useMemo(() => ({ openMenu, menuOpen }), [openMenu, menuOpen]);
  return (
    <NavContext.Provider value={nav}>
      <div className="flex min-h-dvh">
        <Sidebar
          admin={admin}
          signOut={signOut}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          menuOpen={menuOpen}
          onCloseMenu={closeMenu}
        />
        {menuOpen && <div aria-hidden className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={closeMenu} />}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </NavContext.Provider>
  );
}

/** ☰ in the top bar, below 1024px only: opens the sidebar. Renders nothing outside the SAO shell. */
export function NavMenuButton() {
  const nav = useContext(NavContext);
  if (!nav) return null;
  return (
    <button
      type="button"
      onClick={nav.openMenu}
      aria-label="Open menu"
      aria-expanded={nav.menuOpen}
      aria-controls="sao-sidebar"
      className="duration-state-change -ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:hidden"
    >
      <Icon name="menu" className="text-[24px]" />
    </button>
  );
}
