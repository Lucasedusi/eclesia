"use client";
import { useRef, useState } from "react";

// Bloqueia também um segundo envio que chegue antes da próxima renderização.
export function useFinanceSubmission<Action extends string = "SAVE">() {
  const locked = useRef(false);
  const [active, setActive] = useState<Action | null>(null);

  function begin(action: Action) {
    if (locked.current) return false;
    locked.current = true;
    setActive(action);
    return true;
  }

  function finish() {
    locked.current = false;
    setActive(null);
  }

  return { active, busy: active !== null, begin, finish };
}
