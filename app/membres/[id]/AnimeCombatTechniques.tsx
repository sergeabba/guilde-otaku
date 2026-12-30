import type { Member } from "../../../data/members";
import { getAnimeCombat } from "../../../lib/anime-combat";
import "./anime-combat.css";

export default function AnimeCombatTechniques({
  member
}: {
  member: Member;
}) {
  const profile = getAnimeCombat(member);

  if (!profile) return null;

  return (
    <section className="gk-anime-combat">
      <div className="gk-anime-combat-head">
        <span>{profile.universe}</span>
        <strong>{profile.role}</strong>
      </div>

      <h3>Techniques du personnage anime</h3>

      <ul>
        {profile.techniques.map(technique => (
          <li key={technique}>{technique}</li>
        ))}
      </ul>
    </section>
  );
}
