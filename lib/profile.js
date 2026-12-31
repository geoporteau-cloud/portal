/* Profile completeness. Each item counts equally; the same list drives the member page and the admin console. */
export function profileItems(user, p = {}, docs = []) {
  const has = (label) => docs.some((d) => d.label === label && d.status !== "Rejected");
  return [
    { label: "Full name", done: !!user?.name },
    { label: "Discipline", done: !!p.discipline },
    { label: "Target country", done: !!p.targetCountry },
    { label: "University", done: !!p.university },
    { label: "Experience", done: !!p.experience },
    { label: "Phone number", done: !!p.phone },
    { label: "Academic record (at least 3 entries with institution and result)", done: (p.academics || []).filter((a) => a.institution && a.result).length >= 3 },
    { label: "Degree transcript", done: has("Degree transcript"), doc: true },
    { label: "CV", done: has("CV"), doc: true },
    { label: "IELTS TRF", done: has("IELTS TRF"), doc: true },
  ];
}
export const percent = (items) => Math.round((items.filter((i) => i.done).length / items.length) * 100);
