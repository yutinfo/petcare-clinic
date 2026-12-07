import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "touch-target h-10 w-full rounded-lg border border-stone-200 bg-white px-3 text-base outline-none lg:text-sm",
          "placeholder:text-stone-400 focus:border-teal focus:ring-2 focus:ring-mint/30",
          className,
        )}
        {...props}
      />
    );
  },
);
