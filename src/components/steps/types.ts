/** Where a step leads; the same screens serve first setup and later edits. */
export interface StepNavigation {
  nextHref: string;
  backHref: string | null;
  submitLabel: string;
}
