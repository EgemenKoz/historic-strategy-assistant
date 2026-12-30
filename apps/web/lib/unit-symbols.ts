import ms from "milsymbol";
import type { Side, StrengthField } from "@/lib/scenario-form";

/*
 * Import only from Server Components: milsymbol is about 200 KB compressed, and the form needs
 * eight fixed images, so they are drawn on the server and sent as plain data URLs.
 */

/** Standard identity in NATO APP-6: 3 is friend, 6 is hostile. */
const IDENTITY: Record<Side, string> = { forces: "3", enemy: "6" };

/** Type of land unit in APP-6. */
const UNIT_TYPE: Record<StrengthField, string> = {
  personnel: "121100", // infantry
  tanks: "120500", // armour
  artillery: "130300", // field artillery
  aircraft: "120800", // fixed-wing aviation
};

/** An image source for every symbol the form can show. */
export type UnitSymbols = Record<Side, Record<StrengthField, string>>;

function drawSymbol(side: Side, field: StrengthField): string {
  // Version 13, real context, side, land unit (10), present, no HQ mark, no size, type, no modifiers.
  const code = `130${IDENTITY[side]}100000${UNIT_TYPE[field]}0000`;
  const symbol = new ms.Symbol(code);
  if (!symbol.isValid()) {
    throw new Error(`Invalid APP-6 symbol code ${code} for ${side}.${field}`);
  }
  return `data:image/svg+xml,${encodeURIComponent(symbol.asSVG())}`;
}

function drawSide(side: Side): UnitSymbols[Side] {
  return {
    personnel: drawSymbol(side, "personnel"),
    tanks: drawSymbol(side, "tanks"),
    artillery: drawSymbol(side, "artillery"),
    aircraft: drawSymbol(side, "aircraft"),
  };
}

export const UNIT_SYMBOLS: UnitSymbols = { forces: drawSide("forces"), enemy: drawSide("enemy") };
