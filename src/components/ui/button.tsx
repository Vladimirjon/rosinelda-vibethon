import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost";

const baseButton =
  "inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-lg text-[17px] font-semibold transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:no-underline";

const variantClasses: Readonly<Record<ButtonVariant, string>> = {
  primary:
    "bg-rojo px-5 text-blanco hover:underline hover:underline-offset-4 disabled:bg-marron-claro",
  accent:
    "bg-amarillo px-5 text-marron hover:underline hover:underline-offset-4 disabled:bg-beige",
  secondary:
    "border border-marron-claro bg-blanco px-4 text-marron hover:bg-beige hover:underline hover:underline-offset-4 disabled:border-beige disabled:bg-beige disabled:text-marron",
  ghost:
    "bg-transparent px-3 text-marron hover:bg-beige hover:underline hover:underline-offset-4 disabled:bg-transparent disabled:text-marron-claro",
};

export function buttonClassName(
  variant: ButtonVariant = "secondary",
  className?: string,
) {
  return [baseButton, variantClasses[variant], className]
    .filter(Boolean)
    .join(" ");
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({
  variant = "secondary",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClassName(variant, className)}
      type={type}
      {...props}
    />
  );
}
