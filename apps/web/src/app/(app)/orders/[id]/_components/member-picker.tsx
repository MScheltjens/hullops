import { graphql, type ServiceType } from "@hullops/graphql";
import { buttonClass } from "@hullops/ui/button";
import { getTranslations } from "next-intl/server";
import { apiAsUser } from "@/lib/server/dal";
import { plannedCandidates } from "@/lib/staffing/crew";
import { addWeeks, mondayOf, toDateOnly } from "@/lib/staffing/week";
import { assignMember } from "../actions";

type Member = { id: string; name: string };

/**
 * The "add a worker" form of the team section. It asks the API for who can be
 * added, which takes extra requests, so the order page wraps it in `Suspense`
 * and shows the rest first.
 */
export async function MemberPicker({
  orderId,
  serviceType,
  vesselId,
  team,
  forTeamLead,
}: {
  orderId: string;
  serviceType: ServiceType;
  vesselId: string;
  team: Member[];
  forTeamLead: boolean;
}) {
  const t = await getTranslations("orderDetail");
  const candidates = forTeamLead
    ? await plannedOnVessel(vesselId, serviceType, team)
    : await inServiceArea(serviceType, team);

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        {forTeamLead ? t("noPlannedToAdd") : t("noOneToAdd")}
      </p>
    );
  }

  return (
    <form action={assignMember.bind(null, orderId)} className="flex gap-3">
      <select
        name="userId"
        required
        defaultValue=""
        aria-label={t("addMember")}
        className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 text-base"
      >
        <option value="" disabled>
          {t("chooseMember")}
        </option>
        {candidates.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.name}
          </option>
        ))}
      </select>
      <button type="submit" className={buttonClass()}>
        {t("add")}
      </button>
    </form>
  );
}

const USERS_IN_SERVICE_AREA = graphql(`
  query ($serviceType: ServiceType) {
    users(role: WORKER, serviceType: $serviceType) {
      id
      name
    }
  }
`);

/**
 * Who a project lead can add: workers in the order's service area not on the
 * team yet. Only workers: the API refuses everyone else (isActiveWorker).
 */
async function inServiceArea(serviceType: ServiceType, team: Member[]) {
  const { users } = await apiAsUser(USERS_IN_SERVICE_AREA, { serviceType });
  return users.filter((u) => !team.some((m) => m.id === u.id));
}

const CREW_PLAN = graphql(`
  query ($week: String!) {
    crewPlan(weekStart: $week) {
      user {
        id
        name
        serviceTypes
      }
      vessel {
        id
      }
    }
  }
`);

/**
 * The workers a team lead can put on this order: those the project lead
 * planned on its vessel this week or next week (the API allows the same).
 */
async function plannedOnVessel(
  vesselId: string,
  serviceType: ServiceType,
  team: Member[],
) {
  const thisWeek = mondayOf(new Date());
  const weeks = [thisWeek, addWeeks(thisWeek, 1)].map(toDateOnly);
  const plans = await Promise.all(
    weeks.map((week) => apiAsUser(CREW_PLAN, { week })),
  );
  return plannedCandidates(
    plans.flatMap((plan) => plan.crewPlan),
    vesselId,
    serviceType,
    team,
  );
}
