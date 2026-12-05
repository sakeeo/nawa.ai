"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Me } from "@/lib/types";
import { UserProvider } from "@/lib/user-context";

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    api
      .get<Me>("/auth/me")
      .then(setMe)
      .catch(() => router.replace("/login"));
  }, [router]);

  async function logout() {
    await api.post("/auth/logout");
    router.replace("/login");
  }

  if (!me) return <p className="p-8 text-sm text-muted">Loading…</p>;

  return (
    <UserProvider value={me}>
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-surface/80 px-6 backdrop-blur">
        <nav className="flex items-center gap-4 text-sm font-medium">
          <Link href="/workspaces" className="font-display text-lg font-bold tracking-tight text-foreground hover:text-foreground">
            NAWA.AI
          </Link>
          {me.user.is_admin && <Link href="/settings/ai" className="rounded-md px-3 py-1.5 text-muted hover:bg-surface-alt hover:text-foreground">AI settings</Link>}
        </nav>
        <div className="flex items-center gap-3 text-sm text-muted">
          {me.user.email}
          <button onClick={logout} className="btn btn-ghost btn-sm">
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1280px] px-6 py-8">{children}</main>
    </UserProvider>
  );
}
