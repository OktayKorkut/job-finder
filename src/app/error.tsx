"use client";

import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-5 py-20">
      <h1 className="text-2xl font-semibold">Bir şeyler ters gitti</h1>
      <p className="text-muted">Kaydettiğin bilgiler duruyor. Tekrar dene; sürerse biraz sonra yeniden gel.</p>
      <Button onClick={reset}>Tekrar dene</Button>
    </main>
  );
}
