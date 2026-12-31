import { z } from "zod";
import { RESOURCE_SECTIONS } from "./models";
import { DISCIPLINES, COUNTRIES } from "./options";
import { isWeb } from "./links";

export const resourceSchema = z.object({
  title: z.string().trim().min(2, "Enter a title.").max(160),
  description: z.string().trim().max(600).optional().default(""),
  url: z.string().trim().max(500).refine(isWeb, "Enter the full link, starting with https://"),
  section: z.enum(RESOURCE_SECTIONS),
  disciplines: z.array(z.enum(DISCIPLINES)).optional().default([]),
  countries: z.array(z.enum(COUNTRIES)).optional().default([]),
});

/* Shown until GIC adds its own resources in /admin/library. Official sources only. */
const au = { countries: ["Australia"], disciplines: [] };
export const STARTER = [
  { ...au, section: "Professional readiness", title: "CPEng pathway (Engineers Australia)", url: "https://www.engineersaustralia.org.au/credentials/chartered", description: "How to become a Chartered Professional Engineer in Australia." },
  { ...au, section: "Country information", title: "Engineers Australia migration skills assessment", url: "https://www.engineersaustralia.org.au/migration-skills-assessment", description: "Skills assessment for engineers who plan to move to Australia." },
  { ...au, section: "Country information", title: "Department of Home Affairs", url: "https://immi.homeaffairs.gov.au/", description: "Official Australian visa and immigration information." },
  { ...au, section: "Country information", title: "Australian Bureau of Statistics", url: "https://www.abs.gov.au/", description: "Official figures on work, pay and population." },
  { ...au, section: "Country information", title: "Labour Market Insights", url: "https://labourmarketinsights.gov.au/", description: "Demand and outlook by occupation in Australia." },
];
