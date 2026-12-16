"use server";

import { graphql } from "@hullops/graphql";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { apiAsUser, type Locale } from "@/shared/server/dal";
import { clearSession } from "@/shared/server/session";

const SET_LOCALE = graphql(`
  mutation ($locale: Locale!) {
    setMyLocale(locale: $locale) {
      locale
    }
  }
`);

export async function logout() {
  await clearSession();
  redirect("/login");
}

/**
 * Saves the user's language in the API (User.locale) and re-renders the
 * page, which then picks up the new language (see src/i18n/request.ts).
 */
export async function setLocale(locale: Locale) {
  await apiAsUser(SET_LOCALE, { locale });
  refresh();
}
