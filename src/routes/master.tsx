import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/lib/auth/superadmin-client";
import { MasterNavigation } from "@/components/master/navigation";

export const Route = createFileRoute("/master")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error: authError } = await supabase.auth.getUser();
    if (authError || !data.user) throw redirect({ to: "/superadmin" });
    const { data: isAdmin, error } = await supabase.rpc("is_super_admin");
    if (error || !isAdmin) throw redirect({ to: "/superadmin" });
  },
  component: MasterLayout,
});

function MasterLayout() {
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.assign("/superadmin");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <div className="min-h-screen bg-surface text-foreground lg:flex">
      <MasterNavigation />
      <div className="min-w-0 flex-1">
        <header className="hidden lg:flex h-16 items-center justify-between border-b border-border bg-card px-8">
          <span className="text-sm font-semibold text-foreground">Administração Kortzo</span>
          <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-hover">
            Área exclusiva do proprietário
          </span>
        </header>
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
