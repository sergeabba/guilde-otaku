"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type NetworkInfo = {
  saveData?: boolean;
  effectiveType?: string;
};

export default function IntentPrefetch() {
  const router = useRouter();

  useEffect(() => {
    let timer = 0;

    const visited = new Set<string>();
    const timestamps: number[] = [];

    function permitted() {
      const connection = (
        navigator as Navigator & {
          connection?: NetworkInfo;
        }
      ).connection;

      return !document.hidden &&
        !connection?.saveData &&
        !/^(slow-2g|2g|3g)$/.test(
          connection?.effectiveType ?? ""
        ) &&
        !/^\/(?:admin|awards|vote|api)(?:[/-]|$)/.test(
          window.location.pathname
        );
    }

    function targetPath(target: EventTarget | null) {
      if (!(target instanceof Element)) return null;

      const anchor = target.closest("a[href]");

      if (anchor instanceof HTMLAnchorElement) {
        if (anchor.target || anchor.hasAttribute("download")) {
          return null;
        }

        const url = new URL(anchor.href, location.href);

        if (url.origin !== location.origin) return null;
        if (url.pathname === location.pathname) return null;

        if (/^\/(?:admin|api|awards|vote)(?:[/-]|$)/.test(
          url.pathname
        )) return null;

        return url.pathname + url.search;
      }

      const member = target.closest("[data-member-id]");
      const id = member?.getAttribute("data-member-id");

      return id && /^\d+$/.test(id)
        ? `/membres/${id}`
        : null;
    }

    function prefetch(path: string) {
      if (!permitted() || visited.has(path)) return;

      const now = Date.now();

      while (
        timestamps.length &&
        now - timestamps[0] > 12000
      ) {
        timestamps.shift();
      }

      if (timestamps.length >= 2 || visited.size >= 80) return;

      visited.add(path);
      timestamps.push(now);

      try {
        router.prefetch(path);
      } catch {
        visited.delete(path);
      }
    }

    function cancel() {
      window.clearTimeout(timer);
    }

    function hover(event: PointerEvent) {
      cancel();

      if (event.pointerType !== "mouse") return;
      if (!permitted()) return;

      const path = targetPath(event.target);
      if (!path) return;

      timer = window.setTimeout(
        () => prefetch(path),
        240
      );
    }

    document.addEventListener(
      "pointerover", hover, { passive: true }
    );

    document.addEventListener(
      "pointerout", cancel, { passive: true }
    );

    document.addEventListener(
      "visibilitychange", cancel
    );

    return () => {
      cancel();
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("pointerout", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [router]);

  return null;
}
