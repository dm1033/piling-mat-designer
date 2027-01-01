import { COMPANY, CONTACT, PRICE_PENCE } from "@shared/service";
/**
 * BRE470 Piling Mat Designer — Product Configuration
 * Per-design payment model: £300.00 for a design review
 */

export const CPD_PRODUCT = {
  id: "bre470_cpd",
  name: "BRE470 CPD Presentation — 1 Hour Structured CPD",
  description:
    "1-hour CPD presentation on working platform design with reference to BR 470 (BRE 2004). Covers methodology, compliance under CDM 2015 & BS 5975:2024, common failure modes, and live design tool demonstration. Certificate of attendance included.",
  priceGBP: 1999, // £19.99 in pence
  currency: "gbp" as const,
};

export const PRODUCT = {
  id: "bre470_design",
  name: "BRE470 engineering review and design pack",
  description:
    "Engineering review by David Miller. After review and acceptance, the PDF pack is delivered by email with calculations, dimensioned drawings, risk assessment and method statement (RAMS) and an inspection and test plan (ITP).",
  priceGBP: PRICE_PENCE, // £300.00 in pence
  currency: "gbp" as const,
};

/**
 * Certificate metadata
 */
export const CERTIFICATE = {
  designer: "David Miller",
  title: "Temporary Works Designer",
  company: COMPANY,
  email: CONTACT,
  phone: "07900 984900",
  standard: "BR 470 (BRE 2004)",
  standardTitle:
    "Working Platforms for Tracked Plant — Good Practice Guide to the Design, Installation, Maintenance and Repair of Ground-supported Working Platforms",
};

/** Helper: format price for display */
export function formatPrice(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}
