// store.js for a React app. Copy both files into src, and in store.js write `export` in front of `function createStore`.
//
//   export const { store, useStore } = createReactStore<State>({ key: "udhaar.v1", clean, tell });   // clean and tell: see store.js
//   function List() { const { customers } = useStore(); ... }                                         // drawn again after every change
//   const problem = store.change((s) => { s.customers.push(c); }, "Customer added");                  // change s inside here only
//
// Work out today's date while drawing, not at the top of a file: the app is drawn again at midnight.
import { useSyncExternalStore } from "react";
// @ts-ignore: plain JavaScript, its types are here
import { createStore } from "./store.js";

type Options<T> = {
  key: string;
  clean: (data: any, about: { first: boolean; damaged: () => void }) => T; // data is whatever was saved: check every field
  tell: (message: string) => void;
};
type Store<T> = {
  get: () => T;
  added: () => number; // records typed into the sample book
  change: (edit: (draft: T) => { refuse: string } | void, label?: string) => string; // "" or what went wrong
  undo: () => string;
  undoLabel: () => string;
  dismiss: () => void;
};

export function createReactStore<T>(options: Options<T>) {
  let drawn = 0;
  const listeners = new Set<() => void>();
  const store: Store<T> = createStore({ ...options, draw: () => { drawn++; listeners.forEach((f) => f()); } });
  const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
  const useStore = () => { useSyncExternalStore(subscribe, () => drawn); return store.get(); };
  return { store, useStore };
}
