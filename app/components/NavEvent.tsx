"use client";
// Événement à la une (Awards en décembre, ou tout événement choisi dans l'administration) :
// transmis par le layout à l'en-tête pour l'ordinateur, le dock mobile et le sommaire.
import { createContext, useContext } from "react";

export interface NavEventData { title: string; href: string; accent: string; kind: "awards" | "custom" }
const Ctx = createContext<NavEventData | null>(null);

export function NavEventProvider({ value, children }: { value: NavEventData | null; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useNavEvent = () => useContext(Ctx);
