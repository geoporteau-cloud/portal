import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Privacy · GIC" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy">
      <p>GIC stores your profile and documents securely, with access limited to you, GIC staff and the consultant you book.</p>
      <p>Your data is not used to train any AI model. You can ask GIC to export or delete your data at any time.</p>
    </LegalPage>
  );
}
