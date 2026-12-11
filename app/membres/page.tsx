import { redirect } from "next/navigation";

// L'annuaire est la page d'accueil : /membres (adresse souvent tapée à la main) y renvoie.
export default function MembresIndex() {
  redirect("/#annuaire");
}
