import { requireUser } from "@/shared/server/dal";
import { Header } from "./_shell/header";

/**
 * The shell around every page that needs login. The "(app)" folder is a
 * route group: it groups these pages under one layout without adding
 * "/app" to their URLs.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  // The header asks for the user too; this one keeps the check in the layout.
  await requireUser();

  return (
    <>
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:py-8">
        {children}
      </main>
    </>
  );
}
