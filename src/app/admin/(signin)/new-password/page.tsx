import type { Metadata } from "next";
import { requireStep } from "@/lib/auth/admin";
import { FIRST_SIGN_IN_STEPS } from "@/lib/auth/steps";
import { SignInCard } from "../SignInCard";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Choose your password" };

/** Step 3 of 3 on a first sign-in, and after another SAO resets this account. */
export default async function NewPasswordPage() {
  const { admin } = await requireStep("password");
  return (
    <SignInCard
      icon="password"
      step={`Step 3 of ${FIRST_SIGN_IN_STEPS}`}
      title="Choose your own password"
      subtitle={<>Replace the temporary password for {admin.email}. Only you should know this one.</>}
    >
      <NewPasswordForm />
    </SignInCard>
  );
}
