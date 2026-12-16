import { describe, expect, it } from "vitest";

import {
  registryColorToApp,
  registryMakeToCatalog,
  registryModelToCatalog,
  registryPrefill,
} from "@/lib/vehicle/registry-prefill";

describe("registry prefill", () => {
  it("maps Hebrew manufacturer names to catalog makes", () => {
    expect(registryMakeToCatalog("טויוטה יפן")).toBe("Toyota");
    expect(registryMakeToCatalog("יונדאי ד. קורי")).toBe("Hyundai");
    expect(registryMakeToCatalog("מרצדס בנץ גרמנ")).toBe("Mercedes-Benz");
    expect(registryMakeToCatalog("ב מ וו גרמניה")).toBe("BMW");
    expect(registryMakeToCatalog("מרוטי סוזוקי")).toBe("Suzuki");
    expect(registryMakeToCatalog("מ.ג'י סין")).toBe("MG");
    expect(registryMakeToCatalog("פולקסווגן-ספרד")).toBe("Volkswagen");
    expect(registryMakeToCatalog("צ'רי סין")).toBeNull();
    expect(registryMakeToCatalog(null)).toBeNull();
  });

  it("matches commercial names to catalog models", () => {
    expect(registryModelToCatalog("Toyota", "COROLLA HSD SDN")).toBe("Corolla");
    expect(registryModelToCatalog("Toyota", "COROLLA CROSS")).toBe("Corolla Cross");
    expect(registryModelToCatalog("Toyota", "RAV 4 HYBRID")).toBe("RAV4");
    expect(registryModelToCatalog("Mazda", "MAZDA 3")).toBe("3");
    expect(registryModelToCatalog("Mazda", "MAZDA CX-5")).toBe("CX-5");
    expect(registryModelToCatalog("Mazda", "CX-30")).toBe("CX-30");
    expect(registryModelToCatalog("Skoda", "NEW OCTAVIA")).toBe("Octavia");
    expect(registryModelToCatalog("Kia", "SPORTAGE HEV")).toBe("Sportage");
  });

  it("keeps an unknown model as typed, in title case", () => {
    expect(registryModelToCatalog("Renault", "FLUENCE")).toBe("Fluence");
    expect(registryModelToCatalog("Mazda", "323")).toBe("323");
  });

  it("maps registry colors by their first color word", () => {
    expect(registryColorToApp("שנהב לבן")).toBe("white");
    expect(registryColorToApp("כסף מטלי")).toBe("silver");
    expect(registryColorToApp("אפור כחול מטלי")).toBe("gray");
    expect(registryColorToApp("כסף כחלחל מטלי")).toBe("silver");
    expect(registryColorToApp("תכלת מטאלי")).toBe("blue");
    expect(registryColorToApp("אדום כהה (יין)")).toBe("red");
    expect(registryColorToApp("בז מטאלי")).toBe("beige");
    expect(registryColorToApp("כתום")).toBe("other");
    expect(registryColorToApp("לא ידוע")).toBeNull();
  });

  it("builds the whole prefill and a description without the VIN", () => {
    const prefill = registryPrefill({
      plate: "6114911",
      manufacturer: "פורד בלגיה",
      model: "GALAXY",
      year: 2013,
      color: "אפור כהה",
      vin: "WF0MXXGBWMDA55458",
    });
    expect(prefill).toEqual({
      make: "Ford",
      model: "Galaxy",
      year: 2013,
      color: "gray",
      description: "פורד בלגיה GALAXY 2013, אפור כהה",
    });
    expect(JSON.stringify(prefill)).not.toContain("55458");
  });
});
