import { Outlet, useNavigation } from "react-router";
import { useSessionUser, usesOfficeApp } from "@/features/session/session";
import { UseMobileAppNotice } from "@/features/session/use-mobile-app-notice";
import { Header } from "./header";

/**
 * The frame around every page: the header, and the page below it. A role
 * the office app isn't for sees a pointer to the mobile app instead of any
 * page (UX only; the API enforces the rules).
 */
export function Layout() {
  const user = useSessionUser();
  const navigating = useNavigation().state !== "idle";
  return (
    // Background and text colour come from the theme (body).
    <div className="min-h-screen">
      <Header />
      {/* A slim bar under the header while a navigation's loaders run. */}
      <div
        aria-hidden="true"
        className={
          navigating
            ? "h-0.5 animate-pulse bg-accent motion-reduce:animate-none"
            : "h-0.5"
        }
      />
      <main className="mx-auto max-w-6xl p-6">
        {usesOfficeApp(user.role) ? <Outlet /> : <UseMobileAppNotice />}
      </main>
    </div>
  );
}
