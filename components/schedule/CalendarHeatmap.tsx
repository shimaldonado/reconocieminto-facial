// interview-filter-ui/components/schedule/CalendarHeatmap.tsx
"use client";

import { DayAvailability } from "@/types";

type Props = {
  monthLabel: string;
  days: DayAvailability[];
  selectedDate?: string;
  onSelect: (dateISO: string) => void;
};

function dayColorClass(booked: number, capacity: number) {
  if (booked >= capacity) return "bg-red-600/20 border-red-600/40";
  if (booked >= 1) return "bg-yellow-600/20 border-yellow-600/40";
  return "bg-green-600/20 border-green-600/40";
}

export default function CalendarHeatmap({ monthLabel, days, selectedDate, onSelect }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{monthLabel}</h2>

        <div className="flex gap-2 text-xs">
          <span className="px-2 py-1 rounded border bg-green-600/20">Disponible</span>
          <span className="px-2 py-1 rounded border bg-yellow-600/20">Pocos cupos</span>
          <span className="px-2 py-1 rounded border bg-red-600/20">Lleno</span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map((d) => {
          const isSelected = d.date === selectedDate;

          return (
            <button
              key={d.date}
              onClick={() => onSelect(d.date)}
              className={[
                "rounded-md border p-2 text-left transition",
                dayColorClass(d.booked, d.capacity),
                isSelected ? "ring-2 ring-black" : "hover:opacity-90",
              ].join(" ")}
              title={`${d.date} - ${d.booked}/${d.capacity}`}
            >
              <div className="text-xs font-medium">{d.date.split("-")[2]}</div>
              <div className="text-[10px] text-gray-600">
                {d.booked}/{d.capacity}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
