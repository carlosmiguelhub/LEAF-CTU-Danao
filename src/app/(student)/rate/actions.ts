"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type Student, currentStudent } from "@/lib/auth/student";
import { db } from "@/lib/db/server";
import { noteReceiptIfComplete } from "@/modules/notifications/server";
import { SIGNED_OUT, studentRefusal } from "@/modules/forms/messages";
import type { SendResult } from "@/modules/forms/queue";
import { COMMENT_MAX, ITEM_COUNT } from "@/modules/sast/instrument";

/**
 * Rating form writes. The database checks the rest in one step each: the period is open, the student is
 * enrolled and hasn't marked the class "not my class", the form isn't submitted, and (on submit) all 30
 * items are answered. The score is computed there and never comes back.
 */

const classId = z.number().int().positive();
const answer = z.object({
  classId,
  item: z.number().int().min(1).max(ITEM_COUNT),
  score: z.number().int().min(1).max(5),
});
const comment = z.object({ classId, text: z.string().max(COMMENT_MAX) });

/*
 * Unlike pages, these don't redirect when the session is gone (SIGNED_OUT): a redirect would pull the student
 * off the form mid-rating. The queue stops and the form says to sign in again; the phone keeps the answers.
 */

async function student(): Promise<Student | null> {
  return currentStudent();
}

const BAD_INPUT: SendResult = { ok: false, error: "That answer couldn't be read. Reload the page.", final: true };

async function run(fn: string, args: Record<string, unknown>): Promise<SendResult> {
  const { error } = await db().rpc(fn, args);
  if (!error) return { ok: true };
  if (error.code === "P0001" || error.code === "23514") return { ok: false, ...studentRefusal(error.message) };
  throw new Error(`${fn}: ${error.message}`);
}

/** One tap. Called by the autosave queue. */
export async function saveAnswer(input: { classId: number; item: number; score: number }): Promise<SendResult> {
  const s = await student();
  if (!s) return SIGNED_OUT;
  const p = answer.safeParse(input);
  if (!p.success) return BAD_INPUT;
  return run("student_save_answer", {
    p_student: s.id,
    p_class: p.data.classId,
    p_item: p.data.item,
    p_score: p.data.score,
  });
}

/** The optional comment; empty clears it. */
export async function saveComment(input: { classId: number; text: string }): Promise<SendResult> {
  const s = await student();
  if (!s) return SIGNED_OUT;
  const p = comment.safeParse(input);
  if (!p.success)
    return { ok: false, error: `Keep the comment under ${COMMENT_MAX.toLocaleString()} characters.`, final: false };
  return run("student_save_comment", { p_student: s.id, p_class: p.data.classId, p_comment: p.data.text });
}

/** Submit: locks the form. Returns nothing about the score. */
export async function submitForm(input: { classId: number }): Promise<SendResult> {
  const s = await student();
  if (!s) return SIGNED_OUT;
  const p = classId.safeParse(input.classId);
  if (!p.success) return BAD_INPUT;
  const result = await run("student_submit", { p_student: s.id, p_class: p.data });
  if (result.ok) {
    revalidatePath("/forms");
    await receiptNote(s.id);
  }
  return result;
}

/** "Not my class": hide a wrongly loaded class (or put it back) while it is open and unsubmitted. */
export async function setNotMine(input: { classId: number; notMine: boolean }): Promise<SendResult> {
  const s = await student();
  if (!s) return SIGNED_OUT;
  const p = z.object({ classId, notMine: z.boolean() }).safeParse(input);
  if (!p.success) return BAD_INPUT;
  const result = await run("student_set_not_mine", {
    p_student: s.id,
    p_class: p.data.classId,
    p_not_mine: p.data.notMine,
  });
  if (result.ok) {
    revalidatePath("/forms");
    await receiptNote(s.id);
  }
  return result;
}

/** "Your receipt is ready" in the bell once every form is in. A failure here never fails the submit. */
async function receiptNote(studentId: number) {
  try {
    await noteReceiptIfComplete(studentId);
  } catch (e) {
    console.error("receipt note", e);
  }
}
