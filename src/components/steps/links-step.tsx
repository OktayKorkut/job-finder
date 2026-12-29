"use client";

import { useState } from "react";
import { submitLinks } from "@/app/actions";
import { StepFooter } from "../step-footer";
import { Field, TextInput } from "../ui";
import { useStep } from "../use-step";
import type { StepNavigation } from "./types";

export interface Links {
  github: string;
  linkedin: string;
  website: string;
}

export function LinksStep({ initial, navigation }: { initial: Links; navigation: StepNavigation }) {
  const [links, setLinks] = useState(initial);
  const { submit, pending, message, errors } = useStep(navigation.nextHref);
  const bind = (name: keyof Links) => ({
    value: links[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setLinks({ ...links, [name]: e.target.value }),
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit(() => submitLinks(links));
      }}
    >
      <p className="text-muted">Hepsi isteğe bağlı. Boş bıraktığın alanı başvurularda kullanmayız.</p>
      <Field
        label="GitHub"
        hint="Kullanıcı adın yeterli. Yalnızca herkese açık repolarından proje ve dil bilgisi okunur."
        error={errors.github}
      >
        <TextInput autoCapitalize="none" autoCorrect="off" spellCheck={false} {...bind("github")} />
      </Field>
      <Field
        label="LinkedIn"
        hint="Profil adresin. Başvuru formlarına yazılır, profilin okunmaz."
        error={errors.linkedin}
      >
        <TextInput inputMode="url" autoCapitalize="none" spellCheck={false} {...bind("linkedin")} />
      </Field>
      <Field label="Kişisel site veya portfolyo" error={errors.website}>
        <TextInput inputMode="url" autoCapitalize="none" spellCheck={false} {...bind("website")} />
      </Field>
      <StepFooter
        backHref={navigation.backHref}
        message={message}
        pending={pending}
        label={navigation.submitLabel}
      />
    </form>
  );
}
