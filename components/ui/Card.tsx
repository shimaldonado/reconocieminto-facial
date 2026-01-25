"use client";

import { ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  variant?: "default" | "soft";
};

export default function Card({
  children,
  className = "",
  variant = "default",
}: Props) {
  const base =
    "relative border rounded-xl p-6 shadow-lg card-content";
  const style =
    variant === "soft"
      ? "card-soft"
      : "bg-white";

  return (
    <div className={`${base} ${style} ${className}`}>
      {children}
    </div>
  );
}
