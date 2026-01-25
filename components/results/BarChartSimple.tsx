"use client";

type Item = { label: string; value: number }; // value 0..100

export default function BarChartSimple({ title, items }: { title: string; items: Item[] }) {
  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="text-sm font-medium">{title}</div>

      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.label} className="space-y-1">
            <div className="flex justify-between text-xs text-gray-600">
              <span>{it.label}</span>
              <span>{it.value}%</span>
            </div>

            <div className="h-3 w-full rounded bg-gray-200 overflow-hidden">
              <div
                className="h-3 bg-black"
                style={{ width: `${Math.max(0, Math.min(100, it.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        (Mock) Luego estos valores vendrán de los modelos: voz/emoción/postura.
      </p>
    </div>
  );
}
