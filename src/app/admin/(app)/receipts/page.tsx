import type { Metadata } from "next";
import { ActionForm, FormInput, SubmitButton } from "@/components/sao/ActionForm";
import { Notice } from "@/components/sao/Notice";
import { requireAdmin } from "@/lib/auth/admin";
import { RECEIPT_NOT_CONFIGURED, readReceiptSecret } from "@/modules/receipts/code";
import { AdminTopBar } from "../AdminTopBar";
import { checkReceipt } from "./actions";

export const metadata: Metadata = { title: "Check a receipt" };

/**
 * Check a student's completion receipt (docs/plans/completion-receipt.md). The code on the student's phone or PDF
 * is compared with the one their forms give now, so an edited screenshot or a receipt from before a void fails.
 */
export default async function ReceiptsPage() {
  await requireAdmin();
  const configured = readReceiptSecret() !== null;
  return (
    <>
      <AdminTopBar title="Check a receipt" subtitle="Confirm that a student submitted every form" />
      <main className="flex w-full max-w-[720px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        {!configured && <Notice tone="danger">{RECEIPT_NOT_CONFIGURED}</Notice>}
        <section className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md text-ink">Student and code</h2>
            <p className="font-body text-body-sm text-ink-2">
              Take the Student ID from the student&apos;s school ID, and the code from the receipt on their phone, PDF
              or printout. Upper or lower case, spaces and dashes don&apos;t matter.
            </p>
          </div>
          <ActionForm action={checkReceipt}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormInput
                name="studentId"
                label="Student ID"
                mono
                inputMode="numeric"
                maxLength={7}
                autoComplete="off"
                required
              />
              <FormInput
                name="code"
                label="Receipt code"
                mono
                placeholder="LEAF-XXXX-XXXX"
                maxLength={20}
                autoComplete="off"
                required
              />
            </div>
            <div>
              <SubmitButton icon="verified_user" pendingText="Checking…" disabled={!configured}>
                Check receipt
              </SubmitButton>
            </div>
          </ActionForm>
        </section>
        <p className="font-body text-body-sm text-ink-2">
          A receipt only exists once every form is submitted. The check shows counts only, never ratings. You can also
          see a student&apos;s receipt code in Records → Students. Every check is written to the audit log.
        </p>
      </main>
    </>
  );
}
