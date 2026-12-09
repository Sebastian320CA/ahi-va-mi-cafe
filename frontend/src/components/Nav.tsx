"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/services/api";
import type { Me } from "@/types/api";
import { IconBean, IconClose, IconExit, IconMenu } from "./icons";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administración",
  exporter: "Exportador",
  compliance_officer: "Cumplimiento ambiental",
};

export function Nav({ me, simulator }: { me: Me; simulator: boolean }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  const items = [
    { href: "/resumen", label: "Resumen" },
    { href: "/lotes", label: "Lotes" },
    { href: "/alertas", label: "Alertas" },
    { href: "/mapa", label: "Mapa" },
    { href: "/expediente", label: "Expediente" },
    ...(simulator ? [{ href: "/simulador", label: "Simulador" }] : []),
  ];

  // Close menus on navigation and on outside clicks.
  useEffect(() => {
    setMenuOpen(false);
    setUserOpen(false);
  }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const logout = async () => {
    await api.post("/auth/logout");
    window.location.href = "/login";
  };
  const initial = me.full_name.trim().charAt(0).toUpperCase() || "?";

  return (
    <>
      <nav className="sticky top-0 z-40 border-b border-black/[0.06] bg-canvas/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <Link href="/resumen" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <IconBean className="h-5 w-5" />
            Ahí va mi café
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            {items.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`text-[13px] transition-colors ${path.startsWith(href) ? "font-medium text-ink" : "text-muted hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <div ref={userRef} className="relative hidden md:block">
              <button
                onClick={() => setUserOpen((v) => !v)}
                aria-label="Cuenta"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white"
              >
                {initial}
              </button>
              {userOpen ? (
                <div className="absolute right-0 top-11 w-72 rounded-2xl bg-surface p-4 shadow-[0_10px_40px_rgba(0,0,0,0.12)]">
                  <UserInfo me={me} />
                  <button onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm text-link hover:bg-black/[0.04]">
                    <IconExit className="h-4 w-4" /> Cerrar sesión
                  </button>
                </div>
              ) : null}
            </div>
            <button onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"} className="-mr-2 p-2 md:hidden">
              {menuOpen ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile: full-screen menu with large links, like apple.com on phones. */}
      {menuOpen ? (
        <div className="fixed inset-x-0 bottom-0 top-12 z-30 overflow-y-auto bg-canvas px-8 pb-10 pt-6 md:hidden">
          <ul className="space-y-1">
            {items.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={`block py-2 text-[1.75rem] font-semibold tracking-tight ${path.startsWith(href) ? "text-ink" : "text-ink/70"}`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-10 border-t border-hairline pt-6">
            <UserInfo me={me} />
            <button onClick={logout} className="mt-4 flex items-center gap-2 text-sm text-link">
              <IconExit className="h-4 w-4" /> Cerrar sesión
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function UserInfo({ me }: { me: Me }) {
  return (
    <div>
      <div className="font-medium">{me.full_name}</div>
      {me.email ? <div className="text-sm text-muted">{me.email}</div> : null}
      <div className="mt-2 space-y-0.5">
        {me.roles.map((r) => (
          <div key={r.role + r.organization_id} className="text-xs text-subtle">
            {ROLE_LABEL[r.role] ?? r.role} · {r.organization}
          </div>
        ))}
      </div>
    </div>
  );
}
