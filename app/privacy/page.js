import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Privacy · GIC" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy">
      <p>This policy explains what Geoporte International Connect (GIC) collects when you use this platform, why, and who can see it.</p>
      <h3>What we collect</h3>
      <ul>
        <li>Account details: name, email address and password. Passwords are stored only in hashed form.</li>
        <li>Profile details: discipline, target country, university, graduation year, experience, phone number, LinkedIn address, time zone and academic record.</li>
        <li>Documents you upload, such as transcripts, test results, certificates and your CV.</li>
        <li>Session bookings, session feedback, course enrolments, and the messages and files you send through the platform.</li>
        <li>Assessment data: your technical test answers, your English writing, AI document-check results, and the scorecard a consultant completes after your session.</li>
      </ul>
      <h3>Why we use it</h3>
      <ul>
        <li>To run your account, verify your records, arrange consultant sessions and contact you about them.</li>
        <li>We do not sell your personal information.</li>
      </ul>
      <h3>Who can see it</h3>
      <ul>
        <li>Your uploaded documents can be opened by you and by authorised GIC staff. A consultant can open them only while they have a confirmed or completed session with you.</li>
        <li>A consultant you book can see your name, member ID, discipline, target country, the messages you exchange, and, for the session you booked, your academic record, your documents, your LinkedIn address, your AI assessment results and your CV summary.</li>
        <li>Service providers that host the platform, its database and its email process data on GIC&apos;s behalf. They may be located outside your country.</li>
      </ul>
      <h3>AI processing</h3>
      <ul>
        <li>With your consent, your documents, CV, writing and test answers are sent to Claude, an AI service provided by Anthropic, to produce your assessment scores, document checks and development plan.</li>
        <li>AI output is an input to a human process. Documents the AI flags are reviewed by GIC staff, and your final score is released only after a consultant session. You can ask GIC to review any result.</li>
      </ul>
      <h3>Internship placement</h3>
      <ul>
        <li>If your verified score qualifies, you can choose to let GIC share your name, discipline, academic summary and verified score with partner universities, training institutes and employers for internship placement. We share nothing without your agreement, and you can withdraw it at any time on your dashboard. Withdrawing stops new referrals; it does not recall information already shared.</li>
        <li>GIC staff keep private notes about members for programme administration. Administrative actions are recorded in an activity log.</li>
      </ul>
      <h3>Cookies</h3>
      <ul>
        <li>We use one essential cookie to keep you logged in. It expires after 7 days. We do not use advertising cookies.</li>
      </ul>
      <h3>Security and retention</h3>
      <ul>
        <li>Access is restricted by user role. No system can be guaranteed completely secure.</li>
        <li>When you replace a document, GIC keeps the earlier file and a record of each decision, so the review can be traced.</li>
        <li>We keep your information while your account is active and as long as needed for legal or record-keeping duties.</li>
      </ul>
      <h3>Your choices</h3>
      <ul>
        <li>You can edit your profile and delete documents that have not yet been checked.</li>
        <li>To get a copy of your data, correct it or delete your account, contact GIC support.</li>
      </ul>
      <h3>Changes</h3>
      <ul>
        <li>We will post any change to this policy on this page.</li>
      </ul>
    </LegalPage>
  );
}
