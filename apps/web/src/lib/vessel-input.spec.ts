import { describe, expect, it } from "vitest";
import { buildCreateVesselInput } from "./vessel-input";

function form(entries: [string, string][]): FormData {
  const formData = new FormData();
  for (const [name, value] of entries) formData.append(name, value);
  return formData;
}

/** Builds from a form with the required name plus `entries`. */
function build(entries: [string, string][] = []) {
  return buildCreateVesselInput(form([["name", "MV Aurora"], ...entries]));
}

describe("buildCreateVesselInput", () => {
  it("trims the text fields", () => {
    const { input } = buildCreateVesselInput(
      form([
        ["name", "  MV Aurora "],
        ["imoNumber", " 9074729 "],
        ["vesselType", " yacht\n"],
      ]),
    );

    expect(input).toMatchObject({
      name: "MV Aurora",
      imoNumber: "9074729",
      vesselType: "yacht",
    });
  });

  it("leaves empty optional fields out", () => {
    const { input } = build([
      ["imoNumber", ""],
      ["vesselType", "  "],
      ["lengthM", ""],
    ]);

    expect(input?.imoNumber).toBeUndefined();
    expect(input?.vesselType).toBeUndefined();
    expect(input?.lengthM).toBeUndefined();
  });

  it("turns the length into a number", () => {
    expect(build([["lengthM", "84.5"]]).input?.lengthM).toBe(84.5);
  });

  it("names a missing name and a length that isn't a number", () => {
    expect(buildCreateVesselInput(form([["lengthM", "long"]])).invalid).toEqual(
      ["name", "lengthM"],
    );
  });
});
