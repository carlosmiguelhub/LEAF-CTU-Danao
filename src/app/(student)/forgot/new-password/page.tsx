import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeader } from "@/components/student/AuthHeader";
import { ticketStudent } from "@/lib/auth/student";
import { AuthPage } from "../../_forms/AuthPage";
import { NewPasswordForm } from "../../_forms/NewPasswordForm";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function NewPasswordPage() {
  if (!(await ticketStudent("reset"))) redirect("/forgot?expired=1");
  return (
    <AuthPage from="/forgot">
      <AuthHeader
        icon="key"
        step="Step 2 of 2"
        title="Choose a new password"
        subtitle="Saving it signs you out on every other phone or computer."
      />
      <NewPasswordForm purpose="reset" restart="/forgot" />
    </AuthPage>
  );
}
