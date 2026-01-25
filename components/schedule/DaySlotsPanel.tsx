"use client";

import { Slot } from "@/types";

type Props = {
  dateISO?: string;
  slots: Slot[];
  selectedTime?: string;
  onSelectTime: (time: string) => void;
};

export default function DaySlotsPanel({ dateISO, slots, selectedTime, onSelectTime }: Props) {
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Horarios {dateISO ? `(${dateISO})` : ""}</h2>

      {!dateISO ? (
        <p className="text-sm text-gray-600">Selecciona un día para ver horarios.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {slots.map((s) => {
            const isBlocked = s.status === "booked" || s.status === "disabled";
            const isSelected = selectedTime === s.time;

            return (
              <button
                key={`${s.time}-${s.status}`}
                disabled={isBlocked}
                onClick={() => onSelectTime(s.time)}
                className={[
                  "px-3 py-2 rounded-md border text-sm transition",
                  isBlocked ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-50",
                  isSelected ? "bg-black text-white" : "",
                ].join(" ")}
              >
                {s.time}{" "}
                {s.status === "booked" ? "(ocupado)" : s.status === "disabled" ? "(no disponible)" : ""}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
