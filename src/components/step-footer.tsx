import Link from "next/link";
import { Button, Notice } from "./ui";

export function StepFooter({
  backHref,
  message,
  pending,
  label,
  disabled,
  onSubmit,
}: {
  backHref: string | null;
  message: string;
  pending: boolean;
  label: string;
  disabled?: boolean;
  /** Left out when the button submits the surrounding form. */
  onSubmit?: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 border-t border-line pt-6">
      {message && <Notice tone="danger">{message}</Notice>}
      <div className="flex flex-wrap items-center gap-5">
        <Button
          type={onSubmit ? "button" : "submit"}
          onClick={onSubmit}
          pending={pending}
          pendingLabel="Kaydediliyor…"
          disabled={disabled}
        >
          {label}
        </Button>
        {backHref && (
          <Link href={backHref} className="inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline">
            Geri
          </Link>
        )}
      </div>
    </div>
  );
}
