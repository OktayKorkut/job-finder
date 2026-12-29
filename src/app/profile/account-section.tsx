"use client";

import { useState, useTransition } from "react";
import { deleteAccount, signOut } from "@/app/actions";
import { Button, Notice } from "@/components/ui";

export function AccountSection({ email }: { email: string }) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <section className="flex flex-col items-start gap-4 border-t border-line pt-6">
      <h2 className="text-lg font-semibold">Hesap</h2>
      <p className="text-muted wrap-anywhere">{email}</p>
      <div className="flex flex-wrap gap-3">
        <form action={signOut}>
          <Button type="submit" variant="secondary">
            Çıkış yap
          </Button>
        </form>
        {!confirming && (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Hesabımı sil
          </Button>
        )}
      </div>
      {confirming && (
        <div className="flex flex-col gap-3 rounded-lg border border-danger p-4">
          <p>CV dosyaların, bilgilerin ve tercihlerin kalıcı olarak silinir. Bu işlem geri alınamaz.</p>
          {failed && <Notice tone="danger">Hesap silinemedi. Biraz sonra tekrar dene.</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="danger"
              pending={pending}
              pendingLabel="Siliniyor…"
              onClick={() => {
                setFailed(false);
                startTransition(async () => {
                  const result = await deleteAccount();
                  if (result && !result.ok) setFailed(true);
                });
              }}
            >
              Evet, kalıcı olarak sil
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Vazgeç
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
