"use client";

import { PillButton } from "@/components/student/PillButton";

/** Opens the browser's print dialog; the page's print styles leave only the receipt. Phones also offer "Save as PDF". */
export function PrintButton() {
  return (
    <PillButton variant="outlined" icon="print" block large onClick={() => window.print()}>
      Print
    </PillButton>
  );
}
