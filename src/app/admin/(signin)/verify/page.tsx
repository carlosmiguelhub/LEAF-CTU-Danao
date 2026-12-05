import type { Metadata } from "next";
import { requireStep } from "@/lib/auth/admin";
import { SignInCard } from "../SignInCard";
import { VerifyForm } from "./VerifyForm";

export const metadata: Metadata = { title: "Enter your code" };

/** Every sign-in after the first: the authenticator code (the 2FA block of admin_login, as its own step). */
export default async function VerifyPage() {
  const { admin } = await requireStep("verify");
  return (
    <SignInCard title="Enter your code" subtitle={<>Signed in as {admin.email}</>}>
      <VerifyForm />
    </SignInCard>
  );
}
