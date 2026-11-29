"use client";
// Notifiche brevi (es. "Badge sbloccato")
import { useEffect, useSyncExternalStore } from "react";

let items = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function toast(text, kind = "info") {
  const id = Math.random().toString(36).slice(2);
  items = [...items, { id, text, kind }];
  emit();
  setTimeout(() => { items = items.filter((i) => i.id !== id); emit(); }, 4000);
}

export default function Toaster() {
  const list = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => items, () => items);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {list.map((i) => (
        <div key={i.id} className={"toast toast-" + i.kind}>{i.text}</div>
      ))}
    </div>
  );
}
