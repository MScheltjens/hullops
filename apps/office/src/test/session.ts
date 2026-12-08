import { HttpResponse } from "msw";
import { ME, type SessionUser } from "@/features/session/session";
import { api, apiErrorResponse } from "./msw";

/** A project lead, the user the office app is for. Made-up demo data. */
export const projectLead: SessionUser = {
  id: "user-1",
  name: "Lena Hoffmann",
  role: "PROJECT_LEAD",
  locale: "EN",
};

/** MSW handler: the API answers `me` with this user, as with a session cookie. */
export function loggedInAs(user: SessionUser = projectLead) {
  return api.query(ME, () => HttpResponse.json({ data: { me: user } }));
}

/** MSW handler: no session (no cookie, or an expired one). */
export function loggedOut() {
  return api.query(ME, () =>
    apiErrorResponse("UNAUTHENTICATED", "Log in to use this"),
  );
}
