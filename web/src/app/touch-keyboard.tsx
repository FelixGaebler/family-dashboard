"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Big on-screen keyboard for the display (no physical keyboard). German layout incl. umlauts; a symbol layer for passwords.
const LETTERS = ["1234567890ß", "qwertzuiopü", "asdfghjklöä", "yxcvbnm-_."];
const SYMBOLS = ["!\"§$%&/()=?", "@#+*~'`^°|", "<>{}[]\\;:,", "€µ²³¹¼½¬¦"];

export function TouchKeyboard({ onKey, onBackspace }: { onKey: (ch: string) => void; onBackspace: () => void }) {
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const rows = symbols ? SYMBOLS : LETTERS;
  const key = "h-16 min-w-16 flex-1 text-2xl";
  return (
    <div className="flex select-none flex-col gap-2">
      {rows.map((row) => (
        <div key={row} className="flex gap-2">
          {[...row].map((ch) => {
            const out = shift && !symbols ? ch.toUpperCase() : ch;
            return (
              <Button
                key={ch}
                variant="outline"
                className={key}
                onClick={() => {
                  onKey(out);
                  setShift(false); // one-shot shift, like on a phone
                }}
              >
                {out}
              </Button>
            );
          })}
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant={shift ? "default" : "outline"} className="h-16 w-40 text-xl" disabled={symbols} onClick={() => setShift(!shift)}>
          ⇧ Groß
        </Button>
        <Button variant={symbols ? "default" : "outline"} className="h-16 w-40 text-xl" onClick={() => setSymbols(!symbols)}>
          {symbols ? "abc" : "#+="}
        </Button>
        <Button variant="outline" className="h-16 flex-1 text-xl" onClick={() => onKey(" ")}>
          Leerzeichen
        </Button>
        <Button variant="outline" className="h-16 w-40 text-xl" onClick={onBackspace} aria-label="Zeichen löschen">
          ⌫
        </Button>
      </div>
    </div>
  );
}
