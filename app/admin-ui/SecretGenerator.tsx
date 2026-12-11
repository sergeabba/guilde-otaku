"use client";
// Fabrique un secret aléatoire DANS le navigateur (crypto.getRandomValues), pour le coller dans
// les variables d'environnement de Vercel depuis n'importe quel appareil, sans rien installer.
// Le secret n'est envoyé nulle part, n'est enregistré nulle part (ni stockage local, ni journal)
// et disparaît à la fermeture du panneau. Il est masqué par défaut.
import { useState } from "react";
import { Copy, Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";

/** 48 octets aléatoires en base64url : 64 caractères, sans « + », « / » ni « = ». */
export function randomSecret(bytes = 48): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function SecretGenerator() {
  const [secret, setSecret] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const make = () => { setSecret(randomSecret()); setShown(false); setMsg(null); };
  const copy = async () => {
    if (!secret) return;
    try { await navigator.clipboard.writeText(secret); setMsg("Copié. Colle-le dans le champ « Value » de Vercel, puis génère-en un autre pour la variable suivante."); }
    catch { setShown(true); setMsg("Copie automatique refusée par le navigateur : sélectionne le texte affiché et copie-le."); }
  };

  return (
    <section className="am-panel am-secret" aria-labelledby="am-secret-title">
      <h2 id="am-secret-title"><KeyRound size={18} aria-hidden="true" /> Préparer un secret pour Vercel</h2>
      <p className="am-intro">
        Pour <code>AWARDS_CODE_PEPPER</code>, <code>AWARDS_OWNER_SECRET</code>, <code>ADMIN_SESSION_SECRET</code> ou{" "}
        <code>CRON_SECRET</code>. Le secret est fabriqué sur cet appareil, n&apos;est envoyé à aucun serveur et
        n&apos;est gardé nulle part : un secret différent par variable. Ne remplace jamais une variable qui existe déjà.
      </p>
      <div className="am-secret-row">
        <button type="button" className="am-btn" onClick={make}>
          <RefreshCw size={16} aria-hidden="true" /> {secret ? "En générer un autre" : "Générer un secret"}
        </button>
        {secret && (
          <>
            <button type="button" className="am-btn" onClick={copy}><Copy size={16} aria-hidden="true" /> Copier</button>
            <button type="button" className="am-btn" onClick={() => setShown((v) => !v)} aria-pressed={shown}>
              {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />} {shown ? "Masquer" : "Afficher"}
            </button>
          </>
        )}
      </div>
      {secret && (
        <output className="am-secret-value" aria-live="polite" translate="no">
          {shown ? secret : "•".repeat(24) + ` (${secret.length} caractères)`}
        </output>
      )}
      {msg && <p className="am-hint" role="status">{msg}</p>}
    </section>
  );
}
