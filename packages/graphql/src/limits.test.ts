import { describe, expect, it } from "vitest";
// The API's own definitions. These files have no imports, so loading them
// here doesn't pull in Nest or Prisma.
import { ACCESS_TOKEN_LIMITS as apiAccessToken } from "../../../apps/api/src/access-tokens/access-token-limits.ts";
import {
  ORDER_LIMITS as apiOrder,
  PHOTO_LIMITS as apiPhoto,
} from "../../../apps/api/src/orders/order-limits.ts";
import { STAFFING_LIMITS as apiStaffing } from "../../../apps/api/src/staffing/staffing-limits.ts";
import { USER_LIMITS as apiUser } from "../../../apps/api/src/users/user-limits.ts";
import { VESSEL_LIMITS as apiVessel } from "../../../apps/api/src/vessels/vessel-limits.ts";
import * as limits from "./limits.ts";

// When this fails, the API changed a limit: copy the new value into
// src/limits.ts, so the clients enforce what the API does.
describe("limits match the API", () => {
  it.each([
    ["ORDER_LIMITS", limits.ORDER_LIMITS, apiOrder],
    ["PHOTO_LIMITS", limits.PHOTO_LIMITS, apiPhoto],
    ["USER_LIMITS", limits.USER_LIMITS, apiUser],
    ["VESSEL_LIMITS", limits.VESSEL_LIMITS, apiVessel],
    ["STAFFING_LIMITS", limits.STAFFING_LIMITS, apiStaffing],
    ["ACCESS_TOKEN_LIMITS", limits.ACCESS_TOKEN_LIMITS, apiAccessToken],
  ])("%s", (_name, copy, api) => {
    expect(copy).toEqual(api);
  });
});
