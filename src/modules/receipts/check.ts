import { z } from "zod";
import { codesMatch, parseCode } from "./code";

/** The SAO's "Check a receipt" form: the Student ID from the student's school ID, the code from their phone. */
export const checkSchema = z.object({
  studentId: z
    .string()
    .trim()
    .regex(/^\d{7}$/, { error: "Student ID must be 7 digits" }),
  code: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const code = parseCode(v);
      if (!code) {
        ctx.addIssue({ code: "custom", message: "A receipt code looks like LEAF-7K3M-Q9TD" });
        return z.NEVER;
      }
      return code;
    }),
});

export type CheckVerdict =
  /** The code is the one this student's forms give now. */
  | "match"
  /** Every form is submitted, but the typed code is not theirs. */
  | "mismatch"
  /** Some forms are not submitted now (never were, or one was voided after the receipt). */
  | "incomplete"
  /** The student has no class in a started period. */
  | "no_period";

/** Compare the typed code with what the student's forms give now. */
export function checkVerdict(
  receipt: { complete: boolean; code: string | null } | null,
  typedCode: string,
): CheckVerdict {
  if (!receipt) return "no_period";
  if (!receipt.complete || !receipt.code) return "incomplete";
  return codesMatch(receipt.code, typedCode) ? "match" : "mismatch";
}
