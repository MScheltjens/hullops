import { Outlet } from "react-router";
import Header from "@/components/Header";

/** The frame around every page: the header, and the page below it. */
export default function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />
      <main className="mx-auto max-w-6xl p-6">
        <Outlet />
      </main>
    </div>
  );
}
