/* One place for status wording and colours, so every dashboard says the same thing. Safe for browser and server. */
export const DOC_STATUS = {
  Uploaded: ["Submitted", "blue"],
  Parsed: ["AI checked", "blue"],
  Flagged: ["In review", "amber"],
  "Query raised": ["Query raised", "amber"],
  Rejected: ["Rejected", "red"],
  Verified: ["Verified", "green"],
};
export const docLabel = (s) => DOC_STATUS[s]?.[0] || s;
export const docPill = (s) => DOC_STATUS[s]?.[1] || "";

/* Documents that need a decision from GIC. "Query raised" and "Rejected" wait for the member instead. */
export const DOC_OPEN = ["Uploaded", "Parsed", "Flagged"];

export const entryPill = (s) => ({ Verified: "green", "Query raised": "amber", Rejected: "red" }[s] || "");
export const bookingPill = (s) => ({ Confirmed: "green", Completed: "blue", Cancelled: "red", "Pending payment": "amber" }[s] || "");
export const stagePill = (s) => ({ Referred: "blue", Interviewing: "blue", Offer: "amber", Placed: "green", "Not placed": "red" }[s] || "");
export const bandPill = (s) => ({ Green: "green", Amber: "amber", Red: "red" }[s] || "");
export const integrityPill = (s) => ({ Clear: "green", Hold: "amber", Flagged: "red" }[s] || "");
export const integrityHelp = {
  Clear: "No open concerns.",
  Hold: "GIC is checking something. New internship referrals are paused. The score is not changed.",
  Flagged: "A person at GIC confirmed a problem. This sets the Red band and blocks internship referrals.",
};
export const enrolPill = (s) => ({ Requested: "amber", Enrolled: "blue", "In progress": "blue", Completed: "green", Withdrawn: "" }[s] || "");
export const payPill = (s) => ({ Received: "green", Paid: "green", Refunded: "red", Waived: "" }[s] || "amber");
