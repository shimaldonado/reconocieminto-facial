"use client";

import { InputHTMLAttributes } from "react";

export default function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`
        w-full rounded-md px-3 py-2 text-sm
        border border-slate-300
        bg-white text-slate-900
        placeholder-slate-400
        transition-all duration-200
        focus:outline-none
        focus:ring-2 focus:ring-black/30
        focus:border-black
        focus:scale-[1.01]
        ${className}
      `}
    />
  );
}
