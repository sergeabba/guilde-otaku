"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";

export default function DeferredAwardsSection({
  id,
  label,
  children
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = anchor.current;

    if (!node || ready) return;

    function checkHash() {
      if (window.location.hash === "#" + id) {
        setReady(true);
      }
    }

    checkHash();

    window.addEventListener("hashchange", checkHash);

    if (!("IntersectionObserver" in window)) {
      setReady(true);

      return () => {
        window.removeEventListener("hashchange", checkHash);
      };
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", checkHash);
    };
  }, [id, ready]);

  const placeholder = (
    <section
      ref={anchor}
      id={id}
      className="aw-band"
      style={{ minHeight: 180 }}
      aria-busy={ready}
    >
      <div className="aw-wrap">
        <h2 className="aw-h2">{label}</h2>

        {ready ? (
          <p role="status">Chargement...</p>
        ) : (
          <button
            type="button"
            className="aw-btn"
            onClick={() => setReady(true)}
          >
            Afficher {label}
          </button>
        )}
      </div>
    </section>
  );

  if (!ready) return placeholder;

  return (
    <Suspense fallback={placeholder}>
      {children}
    </Suspense>
  );
}
