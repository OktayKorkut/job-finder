"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { FieldErrors, Result } from "@/application/result";

/** Runs a step's action, shows what went wrong, and moves on when it worked. */
export function useStep(nextHref: string) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, startTransition] = useTransition();

  const submit = (action: () => Promise<Result | void>) => {
    setMessage("");
    setErrors({});
    startTransition(async () => {
      const result = await action();
      if (!result || result.ok) return router.push(nextHref);
      setMessage(result.message);
      setErrors(result.fieldErrors ?? {});
    });
  };
  return { submit, pending, message, setMessage, errors };
}
