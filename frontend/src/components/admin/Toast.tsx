"use client";

import {
 createContext,
 useCallback,
 useContext,
 useMemo,
 useState,
 type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
 id: number;
 tone: ToastTone;
 message: string;
}

interface ToastContextValue {
 toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
 const context = useContext(ToastContext);
 if (!context) {
  return { toast: (message, tone = "info") => console.info(`[${tone}] ${message}`) };
 }
 return context;
}

let toastSeq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
 const [items, setItems] = useState<ToastItem[]>([]);

 const dismiss = useCallback((id: number) => {
  setItems((previous) => previous.filter((item) => item.id !== id));
 }, []);

 const toast = useCallback(
  (message: string, tone: ToastTone = "info") => {
   const id = ++toastSeq;
   setItems((previous) => [...previous.slice(-3), { id, tone, message }]);
   window.setTimeout(() => {
    setItems((previous) => previous.filter((item) => item.id !== id));
   }, 4200);
  },
  [],
 );

 const value = useMemo(() => ({ toast }), [toast]);

 return (
  <ToastContext.Provider value={value}>
   {children}
   <div
    aria-live="polite"
    aria-atomic="false"
    className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-2"
   >
    {items.map((item) => (
     <div
      key={item.id}
      role={item.tone === "error" ? "alert" : "status"}
      className={cn(
       "ccs-fade-in pointer-events-auto flex items-start gap-3 rounded-lg px-4 py-3 text-[13px] leading-5",
       item.tone === "success" && "bg-emerald-50 text-emerald-900",
       item.tone === "error" && "bg-red-50 text-red-800",
       item.tone === "info" && "bg-canvas text-ink",
      )}
     >
      <span className="flex-1">{item.message}</span>
      <button
       type="button"
       onClick={() => dismiss(item.id)}
       aria-label="Close message"
       className="shrink-0 text-xs font-semibold opacity-60 transition-opacity hover:opacity-100"
      >
       ✕
      </button>
     </div>
    ))}
   </div>
  </ToastContext.Provider>
 );
}
