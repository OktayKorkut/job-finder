"use client";

import { useState, useTransition } from "react";
import { Button, Field, Notice, TextInput } from "@/components/ui";
import { requestSignInLink } from "./actions";

export function LoginForm({ linkFailed }: { linkFailed: boolean }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div className="flex flex-col gap-4" role="status">
        <h2 className="text-lg font-semibold">E-postanı kontrol et</h2>
        <p>
          <strong className="break-all">{email.trim()}</strong> adresine bir giriş bağlantısı gönderdik. Bağlantıyı bu
          cihazda ve bu tarayıcıda aç.
        </p>
        <p className="text-sm text-muted">Birkaç dakikada gelmezse istenmeyen klasörüne bak.</p>
        <Button variant="secondary" onClick={() => setSent(false)}>
          Başka adres dene
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        startTransition(async () => {
          const result = await requestSignInLink(email);
          if (result.ok) setSent(true);
          else setError(result.message);
        });
      }}
    >
      {linkFailed && !error && (
        <Notice tone="warn">
          Bağlantı açılamadı. Süresi dolmuş, kullanılmış veya başka bir tarayıcıda açılmış olabilir. Yenisini iste.
        </Notice>
      )}
      <Field label="E-posta adresin" error={error}>
        <TextInput
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <Button type="submit" pending={pending} pendingLabel="Gönderiliyor…">
        Giriş bağlantısı gönder
      </Button>
    </form>
  );
}
