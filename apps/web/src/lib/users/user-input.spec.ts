import { describe, expect, it } from "vitest";
import {
  buildCreateUserInput,
  buildResetPasswordInput,
  buildUpdateUserInput,
} from "./user-input";

function form(entries: [string, string][]): FormData {
  const formData = new FormData();
  for (const [name, value] of entries) formData.append(name, value);
  return formData;
}

/** Builds from a complete "create user" form plus `entries`. */
function buildCreate(entries: [string, string][] = []) {
  return buildCreateUserInput(
    form([
      ["name", "Anna Schulz"],
      ["email", "anna@hullops.example"],
      ["role", "WORKER"],
      ...entries,
    ]),
  );
}

describe("buildCreateUserInput", () => {
  it("trims the name and email", () => {
    const { input } = buildCreateUserInput(
      form([
        ["name", "  Anna Schulz "],
        ["email", " anna@hullops.example\n"],
        ["role", "WORKER"],
      ]),
    );

    expect(input?.name).toBe("Anna Schulz");
    expect(input?.email).toBe("anna@hullops.example");
  });

  it("keeps the password exactly as typed", () => {
    expect(buildCreate([["password", "  a b c  "]]).input?.password).toBe(
      "  a b c  ",
    );
  });

  it("leaves a missing password as an empty string, for the API to reject", () => {
    expect(buildCreate().input?.password).toBe("");
  });

  it("collects every checked service area", () => {
    const { input } = buildCreate([
      ["serviceTypes", "CLEANING"],
      ["serviceTypes", "PROTECTION"],
    ]);

    expect(input?.serviceTypes).toEqual(["CLEANING", "PROTECTION"]);
  });

  it("sends no service areas when none are checked", () => {
    expect(buildCreate().input?.serviceTypes).toEqual([]);
  });

  it("names missing fields and unknown codes", () => {
    const { invalid } = buildCreateUserInput(
      form([
        ["role", "BOSS"],
        ["serviceTypes", "PAINTING"],
      ]),
    );

    expect(invalid).toEqual(["name", "email", "role", "serviceTypes"]);
  });
});

describe("buildUpdateUserInput", () => {
  it("carries the user id and the changed fields", () => {
    const { input } = buildUpdateUserInput(
      "user-1",
      form([
        ["name", " Tom "],
        ["role", "PROJECT_LEAD"],
        ["serviceTypes", "PROTECTION"],
      ]),
    );

    expect(input).toEqual({
      userId: "user-1",
      name: "Tom",
      role: "PROJECT_LEAD",
      serviceTypes: ["PROTECTION"],
    });
  });

  it("leaves the role out when the form has none (your own row)", () => {
    expect(
      buildUpdateUserInput("me", form([["name", "Me"]])).input?.role,
    ).toBeUndefined();
  });

  it("sends an empty list when every service area is unchecked", () => {
    // Unchecking everything must clear the areas, not leave them unchanged.
    expect(
      buildUpdateUserInput("u", form([["name", "X"]])).input?.serviceTypes,
    ).toEqual([]);
  });

  it("names an unknown role", () => {
    expect(buildUpdateUserInput("u", form([["role", "BOSS"]])).invalid).toEqual(
      ["role"],
    );
  });
});

describe("buildResetPasswordInput", () => {
  it("sends the password exactly as typed", () => {
    expect(
      buildResetPasswordInput("user-1", form([["password", " new pass "]])),
    ).toEqual({ userId: "user-1", password: " new pass " });
  });
});
