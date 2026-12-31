// Dropdown lists. Replace with the final lists from the client.
export const DISCIPLINES = ["Civil", "Structural", "Geotechnical", "Transport", "Mechanical", "Electrical", "Software and IT", "AI and data"];
export const COUNTRIES = ["Australia", "New Zealand", "United Kingdom", "Canada", "United States", "UAE"];
export const EXPERIENCE = ["Less than 2 years", "2 to 5 years", "6 to 10 years", "More than 10 years"];
export const DOC_LABELS = ["Degree transcript", "IELTS TRF", "CV", "Portfolio", "Technical writing sample", "PEC certificate", "Experience certificate", "Professional certification", "Other"];
export const DEFAULT_ACADEMICS = [
  { stage: "Year 10 / 12", institution: "", result: "" },
  { stage: "Bachelor's degree", institution: "", result: "" },
  { stage: "IELTS Academic", institution: "", result: "" },
  { stage: "PEC registration", institution: "Pakistan Engineering Council", result: "" },
];

/* Phase 2 */
export const TEST_QUESTIONS = 10;
export const TEST_COOLDOWN_DAYS = 30;
export const ENGLISH_COOLDOWN_DAYS = 7;
export const ENGLISH_MIN_WORDS = 150;
export const ENGLISH_MAX_WORDS = 500;
export const MAX_DOC_CHECKS = 3; // AI checks per document
export const ENGLISH_PROMPTS = {
  default:
    "A client with no engineering background asks why your recommended design costs more than a cheaper alternative. Write a clear, professional reply of about 250 words that explains the trade-offs and what you recommend.",
  Civil:
    "Heavy rain has flooded a road near a construction site you manage. Write a short incident report of about 250 words for the project owner: what happened, likely causes, the immediate actions taken and what you recommend next.",
  Structural:
    "During inspection you find cracking in a concrete beam of an occupied building. Write a clear note of about 250 words to the building owner explaining what you found, why it matters and what should happen next.",
  Geotechnical:
    "A site investigation shows softer ground than expected. Write a brief of about 250 words for the project manager explaining the finding, the risk to the design and your recommended options.",
  Transport:
    "A council wants to reduce crashes at a busy intersection. Write a proposal summary of about 250 words that explains your recommended treatment and why it is better than the alternatives.",
  Mechanical:
    "A pump in a plant has failed twice in a month. Write a maintenance report of about 250 words describing the likely causes, your recommended fix and how you would prevent a repeat.",
  Electrical:
    "A site lost power for three hours. Write an incident summary of about 250 words for the operations manager: what happened, probable causes, immediate actions and prevention.",
  "Software and IT":
    "Your team must choose between rewriting a legacy system and improving it step by step. Write a recommendation of about 250 words for a non-technical director, explaining the trade-offs and your choice.",
  "AI and data":
    "A model you built performs well in testing but poorly in production. Write a clear explanation of about 250 words for a manager covering likely causes and how you would investigate and fix it.",
};
export const VERIFY_STATUS_LIST = ["Pending", "Verified", "Query raised", "Rejected"];

/* Phase 3 */
export const ELIGIBLE_MIN_SCORE = 50; // verified score needed to be offered for internship placement (Amber band and above)
export const CONSULTANT_STATUSES = ["Verifying", "Calibrated", "Watch", "Recalibrate"];
export const CALIBRATION_WARN = 12; // average gap (points of 100) between a consultant's score and the AI score that suggests a review
