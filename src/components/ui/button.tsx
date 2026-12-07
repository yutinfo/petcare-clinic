import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "touch-target inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-sm font-medium transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint/50 disabled:pointer-events-none disabled:bg-stone-200 disabled:text-stone-600 disabled:opacity-100 disabled:shadow-none",
  {
    variants: {
      variant: {
        default: "bg-teal text-white hover:bg-teal-deep shadow-sm",
        coral: "bg-coral text-white hover:bg-orange-600 shadow-sm",
        outline: "border border-stone-200 bg-white text-ink hover:bg-stone-50",
        danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-sm",
        subtle: "bg-teal-50 text-teal-deep hover:bg-teal-100",
        ghost: "hover:bg-stone-100 text-ink",
        sun: "bg-sun text-ink hover:bg-amber-500 shadow-sm",
      },
      size: {
        default: "h-10 min-w-10 px-4",
        sm: "h-8 px-3 text-[13px]",
        lg: "h-11 px-5",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
