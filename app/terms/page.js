import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Terms · GIC" };

export default function Terms() {
  return (
    <LegalPage title="Terms of use">
      <p>These terms govern your use of the Geoporte International Connect (GIC) platform. By creating an account you agree to them.</p>
      <h3>What GIC does</h3>
      <ul>
        <li>GIC provides competency assessment and professional development guidance.</li>
        <li>GIC does not provide immigration or migration advice, and does not guarantee a job, visa, registration or licence.</li>
      </ul>
      <h3>Your account</h3>
      <ul>
        <li>Give accurate information and keep your password private.</li>
        <li>You are responsible for activity on your account.</li>
      </ul>
      <h3>Documents and honesty</h3>
      <ul>
        <li>Upload only documents that are genuine and that you have the right to share.</li>
        <li>Verified falsification results in an automatic Red band and a permanent record flag.</li>
      </ul>
      <h3>Consultant sessions</h3>
      <ul>
        <li>Consultants give their own professional opinion.</li>
        <li>You can hold up to two upcoming sessions at a time. The fee is shown before you book.</li>
      </ul>
      <h3>Acceptable use</h3>
      <ul>
        <li>Do not misuse the platform, try to access other people&apos;s data, or send abusive or unlawful content.</li>
        <li>GIC may suspend an account that breaks these terms.</li>
      </ul>
      <h3>Changes</h3>
      <ul>
        <li>GIC may update these terms and will post the new version on this page.</li>
      </ul>
    </LegalPage>
  );
}
