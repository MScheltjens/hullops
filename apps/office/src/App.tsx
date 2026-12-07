import { Route, Routes } from "react-router";
import { useTranslations } from "use-intl";

/**
 * The route table. Pages are added here as features land (#91 onwards);
 * for now there is a placeholder home and a not-found page.
 */
export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />
      <main className="mx-auto max-w-6xl p-6">
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

function Header() {
  const t = useTranslations("app");
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-6 py-3 font-semibold">
        {t("name")}
      </div>
    </header>
  );
}

function HomePage() {
  const t = useTranslations("home");
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-slate-600">{t("intro")}</p>
    </>
  );
}

function NotFoundPage() {
  const t = useTranslations("notFound");
  return <h1 className="text-2xl font-semibold">{t("title")}</h1>;
}
