import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#A3F7BF] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#A3F7BF] text-[#0B0E11] hover:bg-[#8deea9]",
        secondary: "bg-[#1A1E26] text-[#F2F2EF] hover:bg-[#232833] border border-white/10",
        ghost: "text-[#828894] hover:text-[#F2F2EF] hover:bg-white/[0.05]",
        outline: "border border-white/12 bg-transparent text-[#F2F2EF] hover:bg-white/[0.04]"
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        icon: "h-8 w-8"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  )
);
Button.displayName = "Button";

export function StatusTag({
  status
}: {
  status: "Lagging" | "Overextended" | "Aligned" | string;
}) {
  const styles =
    status === "Lagging"
      ? "bg-[#A3F7BF]/15 text-[#A3F7BF] border-[#A3F7BF]/25"
      : status === "Overextended"
        ? "bg-[#FF5A52]/15 text-[#FF5A52] border-[#FF5A52]/25"
        : "bg-white/[0.06] text-[#9EA4B0] border-white/10";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium tracking-tight",
        styles
      )}
    >
      {status}
    </span>
  );
}
