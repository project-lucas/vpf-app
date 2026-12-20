import { OnboardingForm } from "./OnboardingForm";

export const metadata = { title: "Ton profil — VPF" };

export default function OnboardingPage() {
  return (
    <main className="ed ed-terrain min-h-dvh px-5 pb-10 pt-[max(24px,env(safe-area-inset-top))]">
      <div className="mx-auto w-full max-w-md">
        <OnboardingForm />
      </div>
    </main>
  );
}
