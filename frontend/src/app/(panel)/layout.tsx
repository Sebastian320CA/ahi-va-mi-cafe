"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { Loading } from "@/components/ui";
import { api } from "@/services/api";
import type { Me } from "@/types/api";

export default function PanelLayout({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [simulator, setSimulator] = useState(false);

  useEffect(() => {
    api
      .get<Me>("/auth/me")
      .then(setMe)
      .catch(() => (window.location.href = "/login"));
    // The simulator only exists when the backend runs in development mode.
    api
      .get("/dev/simulator/contacts")
      .then(() => setSimulator(true))
      .catch(() => setSimulator(false));
  }, []);

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loading />
      </div>
    );
  }
  return (
    <div className="min-h-screen">
      <Nav me={me} simulator={simulator} />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14 lg:px-8">{children}</main>
    </div>
  );
}
