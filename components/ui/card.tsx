import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card" className={twMerge("rounded-xl border border-stone-200 bg-white text-stone-950 shadow-sm", className)} {...props} />;
}
export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-header" className={twMerge("grid gap-2 px-6 pt-6", className)} {...props} />;
}
export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={twMerge("px-6 pb-6 pt-4", className)} {...props} />;
}
