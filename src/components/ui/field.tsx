import { AlertCircle } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

export function controlClassName(invalid?: boolean, className?: string) {
  return [
    "block min-h-12 w-full rounded-lg bg-blanco px-3.5 py-2.5 text-[17px] text-marron caret-marron placeholder:text-marron-claro transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-beige disabled:bg-beige disabled:text-marron",
    invalid ? "border-2 border-marron" : "border border-marron-claro",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={["grid gap-1.5", className].filter(Boolean).join(" ")}>
      <label
        className="text-[16px] font-semibold text-marron"
        htmlFor={htmlFor}
      >
        {label}
      </label>
      {children}
      {hint && (
        <p className="text-[14px] text-marron-claro" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p
          className="flex items-start gap-2 rounded-lg bg-amarillo px-3 py-2 text-[15px] font-semibold text-marron"
          id={`${htmlFor}-error`}
          role="alert"
        >
          <AlertCircle
            aria-hidden="true"
            className="mt-0.5 shrink-0"
            size={18}
          />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function fieldDescribedBy(
  id: string,
  options: { hasHint?: boolean; hasError?: boolean },
) {
  const ids: string[] = [];
  if (options.hasHint) ids.push(`${id}-hint`);
  if (options.hasError) ids.push(`${id}-error`);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function Input({
  invalid,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={controlClassName(invalid, className)}
      {...props}
    />
  );
}

export function Select({
  invalid,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={controlClassName(invalid, className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function CheckboxField({
  id,
  name,
  label,
  hint,
  checked,
  defaultChecked,
  onChange,
  disabled,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: InputHTMLAttributes<HTMLInputElement>["onChange"];
  disabled?: boolean;
}) {
  return (
    <label
      className="flex min-h-12 cursor-pointer items-start gap-3 py-2 text-[17px] text-marron"
      htmlFor={id}
    >
      <input
        checked={checked}
        className="mt-1 size-5 shrink-0 cursor-pointer accent-marron"
        defaultChecked={defaultChecked}
        disabled={disabled}
        id={id}
        name={name}
        onChange={onChange}
        type="checkbox"
      />
      <span className="grid gap-0.5">
        <span className="font-semibold leading-snug">{label}</span>
        {hint && (
          <span className="text-[14px] font-normal text-marron-claro">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
