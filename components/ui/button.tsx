import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

const button = cva("inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500");

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button data-slot="button" type={type} className={twMerge(clsx(button(), className))} {...props} />;
}
