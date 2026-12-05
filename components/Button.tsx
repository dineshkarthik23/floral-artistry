import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type ButtonBaseProps = {
  children: ReactNode;
  variant?: "primary" | "secondary" | "text";
  className?: string;
};

type ButtonProps = ButtonBaseProps &
  (
    | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children">)
    | ({ href?: never } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">)
  );

const variantClasses = {
  primary: "bg-[var(--ink)] text-[var(--ivory)] hover:bg-[var(--brown)]",
  secondary:
    "border border-[var(--line-strong)] bg-transparent text-[var(--ink)] hover:border-[var(--gold)] hover:bg-[var(--blush)]",
  text: "text-[var(--brown)] underline decoration-[var(--gold)] underline-offset-8 hover:text-[var(--ink)]",
};

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  const classes = `inline-flex min-h-12 items-center justify-center rounded-full px-6 text-sm font-medium tracking-[0.02em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)] ${variantClasses[variant]} ${className}`;

  if ("href" in props && typeof props.href === "string") {
    const { href, ...anchorProps } = props;

    return (
      <Link className={classes} href={href} {...anchorProps}>
        {children}
      </Link>
    );
  }

  const buttonProps = props as Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "className" | "children"
  >;

  return (
    <button className={classes} {...buttonProps}>
      {children}
    </button>
  );
}
