"use client";

import { useState } from "react";
import { quiz } from "@/lib/quiz";

export default function Quiz() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const item = quiz[index];

  function choose(choice: number) {
    if (selected !== null) return;
    setSelected(choice);
  }

  function next() {
    setIndex((current) => (current + 1) % quiz.length);
    setSelected(null);
  }

  return (
    <div className="quiz-card" id="quiz-card">
      <div className="quiz-top">
        <span className="quiz-tag">THE 30-SECOND QUIZ</span>
        <span className="quiz-count">
          {index + 1} / {quiz.length}
        </span>
      </div>
      <h3 id="quiz-question">{item.q}</h3>
      <div className="quiz-options">
        {item.a.map((choice, choiceIndex) => {
          const className = [
            "quiz-option",
            selected !== null && choiceIndex === item.correct ? "correct" : "",
            selected !== null && choiceIndex === selected && selected !== item.correct ? "incorrect" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={choice}
              className={className}
              type="button"
              disabled={selected !== null}
              onClick={() => choose(choiceIndex)}
            >
              {choice}
            </button>
          );
        })}
      </div>
      {selected !== null && (
        <div className="quiz-feedback">
          {selected === item.correct ? "That’s right. " : "Good instinct to pause. "}
          {item.explain}
        </div>
      )}
      {selected !== null && (
        <button className="quiz-next" type="button" onClick={next}>
          {index === quiz.length - 1 ? "Try again" : "Next question"} <span>→</span>
        </button>
      )}
    </div>
  );
}
