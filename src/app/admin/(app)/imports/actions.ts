"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import {
  type CheckResult,
  type ImportInput,
  type PublishResult,
  checkImport,
  publishImport,
} from "@/modules/imports/server";

export type CheckResponse = { ok: true; check: CheckResult } | { ok: false; message: string };

const badInput = (e: unknown) =>
  e instanceof ZodError ? "The file's rows couldn't be read. Choose the file again." : null;

/** Review: re-checks every row on the server and finds "same one?" questions. Writes nothing. */
export async function checkImportAction(input: ImportInput): Promise<CheckResponse> {
  const admin = await requireAdmin();
  try {
    return { ok: true, check: await checkImport(input, admin.userId) };
  } catch (e) {
    const message = badInput(e);
    if (message) return { ok: false, message };
    throw e;
  }
}

/** Publish: writes the valid rows in one transaction, records the batch and the audit entry (in SQL). */
export async function publishImportAction(input: ImportInput): Promise<PublishResult> {
  const admin = await requireAdmin();
  try {
    const result = await publishImport(input, admin.userId);
    if (result.ok) {
      revalidatePath("/admin/imports");
      revalidatePath("/admin/records");
    }
    return result;
  } catch (e) {
    const message = badInput(e);
    if (message) return { ok: false, message };
    throw e;
  }
}
