import type { Role } from "../generated/prisma/client";
import { isActiveWorker, notActiveWorkerMessages } from "./worker-rules";

describe("worker rules", () => {
  const worker = { name: "Mehmet", role: "WORKER" as Role, active: true };

  it("accepts an active worker only", () => {
    expect(isActiveWorker(worker)).toBe(true);
    expect(isActiveWorker({ ...worker, active: false })).toBe(false);
    for (const role of ["PROJECT_LEAD", "TEAM_LEAD", "HR", "ADMIN"] as Role[]) {
      expect(isActiveWorker({ ...worker, role })).toBe(false);
    }
  });

  it("names everyone who can't be planned", () => {
    expect(
      notActiveWorkerMessages([
        worker,
        { name: "Gone", role: "WORKER" as Role, active: false },
        { name: "Hanna", role: "HR" as Role, active: true },
      ]),
    ).toEqual([
      "Gone is not an active worker",
      "Hanna is not an active worker",
    ]);
    expect(notActiveWorkerMessages([worker])).toEqual([]);
  });
});
