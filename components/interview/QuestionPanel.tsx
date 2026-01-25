"use client";

type Props = {
  questions: string[];
  currentIndex: number;
  onNext: () => void;
  onFinish: () => void;
};

export default function QuestionPanel({ questions, currentIndex, onNext, onFinish }: Props) {
  const total = questions.length;
  const q = questions[currentIndex] ?? "";

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="text-sm text-gray-600">
        Pregunta {currentIndex + 1} / {total}
      </div>

      <div className="text-lg font-semibold">{q}</div>

      <div className="flex gap-2">
        {currentIndex < total - 1 ? (
          <button
            onClick={onNext}
            className="px-4 py-2 rounded-md bg-black text-white text-sm"
          >
            Siguiente pregunta
          </button>
        ) : (
          <button
            onClick={onFinish}
            className="px-4 py-2 rounded-md bg-black text-white text-sm"
          >
            Finalizar entrevista
          </button>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Puedes tardarte lo que quieras. El video sigue grabando mientras cambias de pregunta.
      </p>
    </div>
  );
}
