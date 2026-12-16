"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  lookupVehicleRegistry,
  type VehicleRegistryLookupResult,
} from "@/actions/vehicle-registry";
import { VehicleImage } from "@/components/vehicle/VehicleImage";
import { VehicleMakeModelFields } from "@/components/vehicle/VehicleMakeModelFields";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  canonicalizeMake,
  canonicalizeModel,
  getVehicleClass,
} from "@/lib/vehicle/catalog";
import {
  VEHICLE_COLOR_LABELS,
  VEHICLE_COLORS,
  isVehicleColor,
  type VehicleColor,
} from "@/lib/vehicle/colors";
import { formatLicensePlateForDisplay } from "@/lib/vehicle/normalize-plate";
import type { VehicleProfileFields } from "@/lib/vehicle/profile-fields";
import {
  coerceVehicleYear,
  formatMakeModelYear,
  isVehicleYear,
  vehicleYearSelectOptions,
} from "@/lib/vehicle/years";

/** Israeli plates have 7 or 8 digits; shorter ones are looked up on save only. */
const LOOKUP_MIN_DIGITS = 7;
const LOOKUP_DEBOUNCE_MS = 450;

type LookupState =
  | VehicleRegistryLookupResult
  | { status: "idle" }
  | { status: "loading" };

function plateDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export type VehicleFieldsState = {
  fieldErrors?: Record<string, string[]>;
};

type VehicleFieldsProps = {
  initialVehicle: VehicleProfileFields;
  disabled?: boolean;
  showSummary?: boolean;
  showPreview?: boolean;
  /** Show a neutral hero illustration before type/color are chosen. */
  placeholderPreview?: boolean;
  /** Size for the live type/color preview illustration. */
  previewSize?: "default" | "compact" | "hero";
  /** Short nudge when opening the editor (not a full drive-in). */
  previewEmphasis?: boolean;
  state?: VehicleFieldsState;
};

export function VehicleFields({
  initialVehicle,
  disabled = false,
  showSummary = false,
  showPreview = true,
  placeholderPreview = false,
  previewSize = "default",
  previewEmphasis = false,
  state,
}: VehicleFieldsProps) {
  const [vehicleColor, setVehicleColor] = useState(
    () =>
      (isVehicleColor(initialVehicle.vehicle_color ?? "")
        ? initialVehicle.vehicle_color
        : "") as string,
  );
  const [vehicleMake, setVehicleMake] = useState(() =>
    canonicalizeMake(initialVehicle.vehicle_make ?? ""),
  );
  const [vehicleModel, setVehicleModel] = useState(() =>
    canonicalizeModel(
      canonicalizeMake(initialVehicle.vehicle_make ?? ""),
      initialVehicle.vehicle_model ?? "",
    ),
  );
  const [vehicleYear, setVehicleYear] = useState(() => {
    const year = coerceVehicleYear(initialVehicle.vehicle_year);
    return year != null ? String(year) : "";
  });

  const previewColor: VehicleColor | null = isVehicleColor(vehicleColor)
    ? vehicleColor
    : null;
  const previewType = getVehicleClass(
    vehicleMake,
    vehicleModel,
    initialVehicle.vehicle_type,
  );

  const colorOptions = useMemo(
    () => [
      { value: "", label: "בחירת צבע", disabled: true },
      ...VEHICLE_COLORS.map((color) => ({
        value: color,
        label: VEHICLE_COLOR_LABELS[color],
      })),
    ],
    [],
  );

  const yearOptions = useMemo(
    () => [
      { value: "", label: "בחירת שנה", disabled: true },
      ...vehicleYearSelectOptions(),
    ],
    [],
  );

  const plateDefault =
    initialVehicle.license_plate != null && initialVehicle.license_plate !== ""
      ? formatLicensePlateForDisplay(initialVehicle.license_plate)
      : "";
  const [plate, setPlate] = useState(plateDefault);
  const [plateTouched, setPlateTouched] = useState(false);
  const [lookup, setLookup] = useState<LookupState>({ status: "idle" });
  const lookupSeqRef = useRef(0);

  const verifiedPlate = initialVehicle.plate_verified_at
    ? initialVehicle.license_plate
    : null;
  const digits = plateDigits(plate);
  const needsVin = !verifiedPlate || digits !== verifiedPlate;

  // Prefill from the Ministry of Transport registry once the user types a
  // full plate. Saving verifies again on the server.
  useEffect(() => {
    if (!plateTouched || digits.length < LOOKUP_MIN_DIGITS) {
      return;
    }
    const seq = ++lookupSeqRef.current;
    const id = window.setTimeout(() => {
      setLookup({ status: "loading" });
      void lookupVehicleRegistry(digits)
        .catch((): VehicleRegistryLookupResult => ({ status: "unavailable" }))
        .then((result) => {
          if (seq !== lookupSeqRef.current) {
            return;
          }
          setLookup(result);
          if (result.status !== "found") {
            return;
          }
          const { prefill } = result;
          if (prefill.make) {
            setVehicleMake(prefill.make);
            setVehicleModel(prefill.model ?? "");
          }
          if (prefill.year != null && isVehicleYear(prefill.year)) {
            setVehicleYear(String(prefill.year));
          }
          if (prefill.color) {
            setVehicleColor(prefill.color);
          }
        });
    }, LOOKUP_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [digits, plateTouched]);

  return (
    <>
      {showPreview ? (
        <div className="vehicle-illustration-shell">
          <VehicleImage
            vehicleType={previewType}
            vehicleColor={previewColor}
            make={vehicleMake}
            model={vehicleModel}
            year={vehicleYear || null}
            placeholderPreview={placeholderPreview}
            size={previewSize}
            animate={false}
            className={previewEmphasis ? "motion-vehicle-preview-nudge" : ""}
            label={
              previewColor
                ? VEHICLE_COLOR_LABELS[previewColor]
                : "תצוגה מקדימה של הרכב"
            }
          />
        </div>
      ) : null}

      {showSummary &&
      initialVehicle.license_plate &&
      isVehicleColor(initialVehicle.vehicle_color ?? "") ? (
        <p className="text-sm text-foreground" data-testid="vehicle-summary">
          {VEHICLE_COLOR_LABELS[initialVehicle.vehicle_color as VehicleColor]}
          <span className="mt-0.5 block text-muted">
            {formatMakeModelYear(
              initialVehicle.vehicle_make ?? "",
              initialVehicle.vehicle_model ?? "",
              initialVehicle.vehicle_year,
            )}
          </span>
          <span className="mt-0.5 block font-semibold tracking-wide">
            {formatLicensePlateForDisplay(initialVehicle.license_plate)}
          </span>
        </p>
      ) : null}

      <input
        type="hidden"
        name="vehicle_type"
        value={initialVehicle.vehicle_type ?? ""}
      />

      <Input
        id="license_plate"
        name="license_plate"
        label="מספר רכב"
        dir="ltr"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={plate}
        onChange={(event) => {
          setPlate(event.target.value);
          setPlateTouched(true);
          if (plateDigits(event.target.value).length < LOOKUP_MIN_DIGITS) {
            lookupSeqRef.current += 1;
            setLookup({ status: "idle" });
          }
        }}
        disabled={disabled}
        placeholder="12-345-67"
        hint="נבדוק אותו מול מאגר משרד התחבורה."
        error={state?.fieldErrors?.license_plate?.[0]}
      />

      <p
        className="-mt-2 text-xs text-muted empty:hidden"
        aria-live="polite"
        data-testid="vehicle-registry-status"
      >
        {lookup.status === "loading"
          ? "בודקים במאגר משרד התחבורה…"
          : lookup.status === "found"
            ? `נמצא במאגר: ${lookup.prefill.description}. מילאנו את הפרטים, ואפשר לתקן.`
            : lookup.status === "not_found"
              ? "לא מצאנו את המספר במאגר משרד התחבורה. בדקו שהוא נכון."
              : null}
      </p>

      {needsVin ? (
        <Input
          id="vin_suffix"
          name="vin_suffix"
          label="4 התווים האחרונים של מספר השלדה"
          dir="ltr"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={4}
          disabled={disabled}
          placeholder="A1B2"
          hint="מופיע ברישיון הרכב, בשורה ״מספר שלדה״. כך אנחנו מוודאים שהרכב שלכם."
          error={state?.fieldErrors?.vin_suffix?.[0]}
        />
      ) : null}

      <VehicleMakeModelFields
        make={vehicleMake}
        model={vehicleModel}
        onChange={({ make, model }) => {
          setVehicleMake(make);
          setVehicleModel(model);
        }}
        disabled={disabled}
        makeError={state?.fieldErrors?.vehicle_make?.[0]}
        modelError={state?.fieldErrors?.vehicle_model?.[0]}
      />

      <Select
        id="vehicle_year"
        name="vehicle_year"
        label="שנת הרכב"
        options={yearOptions}
        value={vehicleYear}
        onChange={(event) => setVehicleYear(event.target.value)}
        disabled={disabled}
        error={state?.fieldErrors?.vehicle_year?.[0]}
      />

      <Select
        id="vehicle_color"
        name="vehicle_color"
        label="צבע"
        options={colorOptions}
        value={vehicleColor}
        onChange={(event) => setVehicleColor(event.target.value)}
        disabled={disabled}
        error={state?.fieldErrors?.vehicle_color?.[0]}
      />

    </>
  );
}
