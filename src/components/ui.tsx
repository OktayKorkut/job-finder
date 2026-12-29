"use client";

import {
  cloneElement, useId, type ComponentProps, type ReactElement, type ReactNode,
} from "react";

const BUTTONS = {
  primary: "bg-accent text-accent-ink hover:opacity-90",
  secondary: "border border-control bg-surface text-ink hover:bg-accent-soft",
  quiet: "text-accent underline underline-offset-4 hover:no-underline px-1",
  danger: "border border-danger text-danger hover:bg-danger-soft",
};

export function Button({
  variant = "primary",
  pending = false,
  pendingLabel,
  children,
  className = "",
  type = "button",
  disabled = false,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof BUTTONS; pending?: boolean; pendingLabel?: string }) {
  const size = variant === "quiet" ? "min-h-11" : "min-h-11 px-5";
  return (
    <button
      type={type}
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg font-medium disabled:cursor-not-allowed disabled:opacity-60 ${size} ${BUTTONS[variant]} ${className}`}
      {...props}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

type ControlProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactElement<ControlProps>;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {cloneElement(children, { id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const CONTROL =
  "w-full min-w-0 rounded-lg border border-control bg-surface px-3 text-base aria-invalid:border-danger";

export function TextInput(props: ComponentProps<"input">) {
  return <input {...props} className={`${CONTROL} min-h-11 ${props.className ?? ""}`} />;
}
export function TextArea(props: ComponentProps<"textarea">) {
  return <textarea rows={4} {...props} className={`${CONTROL} py-2 ${props.className ?? ""}`} />;
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={`${CONTROL} min-h-11 ${props.className ?? ""}`} />;
}

const TONES = {
  info: "bg-accent-soft text-ink",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
};

export function Notice({ tone = "info", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : undefined} className={`rounded-lg px-4 py-3 text-sm ${TONES[tone]}`}>
      {children}
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
  hint?: string;
}

/** Tappable choices backed by real checkboxes or radios. */
export function Choices({
  legend,
  hint,
  error,
  options,
  selected,
  multiple = false,
  onChange,
}: {
  legend: string;
  hint?: string;
  error?: string;
  options: Option[];
  selected: string[];
  multiple?: boolean;
  onChange: (selected: string[]) => void;
}) {
  const name = useId();
  const toggle = (value: string) => {
    if (!multiple) onChange([value]);
    else onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1.5 font-medium">{legend}</legend>
      {hint && <p className="-mt-2 text-sm text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-control bg-surface px-3.5 py-2 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={option.value}
              checked={selected.includes(option.value)}
              onChange={() => toggle(option.value)}
              className="size-4 shrink-0 accent-accent outline-none"
            />
            <span>
              {option.label}
              {option.hint && <span className="block text-sm text-muted">{option.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
