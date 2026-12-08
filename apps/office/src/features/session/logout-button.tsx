import { Button, type ButtonVariant } from "@hullops/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { request } from "@/shared/api/api";
import { END_SESSION, LOGIN_PATH } from "./session";

/**
 * Ends the session: the API deletes the cookie (endSession), then the cache
 * is cleared and the app goes to the login page.
 *
 * Only after the API confirmed. If the request fails, the cookie is still
 * there; pretending to be logged out would leave a session behind on a
 * shared computer. The button then says so and can be pressed again.
 */
export function LogoutButton({
  variant = "ghost",
}: {
  variant?: ButtonVariant;
}) {
  const t = useTranslations("logout");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const logout = useMutation({
    mutationFn: () => request(END_SESSION),
    onSuccess: async () => {
      // Clear first: the login page's loader sends anyone with `me` in the
      // cache back into the app. The header and layout read the user from
      // the route's loader data, so they don't notice the empty cache.
      queryClient.clear();
      await navigate(LOGIN_PATH, { replace: true });
    },
  });

  return (
    <span className="inline-flex items-center gap-3">
      {logout.isError && (
        <span role="alert" className="text-sm text-danger">
          {t("failed")}
        </span>
      )}
      <Button
        variant={variant}
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        {logout.isPending ? t("pending") : t("submit")}
      </Button>
    </span>
  );
}
