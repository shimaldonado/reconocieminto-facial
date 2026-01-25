"use client";

type Item = { label: string; value: number }; // value 0..100

export default function BarChartSimple({ title, items }: { title: string; items: Item[] }) {
  return (
    <div className="space-y-4">
      <div className="text-lg font-bold text-cyan-300">{title}</div>

      <div className="space-y-3">
        {items.map((it) => {
          // Determinar color según el valor
          const getBarColor = (value: number) => {
            if (value >= 80) return "from-green-400 to-green-600";
            if (value >= 60) return "from-yellow-400 to-yellow-600";
            if (value >= 40) return "from-orange-400 to-orange-600";
            return "from-red-400 to-red-600";
          };

          const getTextColor = (value: number) => {
            if (value >= 80) return "text-green-300";
            if (value >= 60) return "text-yellow-300";
            if (value >= 40) return "text-orange-300";
            return "text-red-300";
          };

          return (
            <div key={it.label} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-300 font-medium">{it.label}</span>
                <span className={`font-bold ${getTextColor(it.value)}`}>
                  {it.value}%
                </span>
              </div>

              <div className="h-4 w-full rounded-full bg-slate-700/50 overflow-hidden shadow-inner">
                <div
                  className={`h-4 bg-linear-to-r ${getBarColor(it.value)} rounded-full transition-all duration-500 ease-out shadow-lg`}
                  style={{ 
                    width: `${Math.max(0, Math.min(100, it.value))}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-purple-300 italic bg-purple-900/20 border border-purple-500/30 rounded-lg p-2">
        💡 (Mock) Luego estos valores vendrán de los modelos: voz/emoción/postura.
      </p>
    </div>
  );
}