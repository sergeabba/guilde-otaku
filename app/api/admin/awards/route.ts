import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { body, fail, failFrom, json } from "../../../../lib/awards/http";
import {
  adminAddVoters, adminDeleteCategory, adminDeleteNominee, adminDuplicateCategory, adminRenewVoter, adminReorder,
  adminRevokeVoter, adminSaveCategory, adminSaveEdition, adminSaveNominee, adminSaveNomineesBulk, adminState,
} from "../../../../lib/awards/server";

// Studio des Awards (admin). Aucune route ici ne renvoie de décompte ni de lauréat non publié.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const ed = Number(req.nextUrl.searchParams.get("edition"));
  try { return json(await adminState(Number.isInteger(ed) && ed > 0 ? ed : null)); } catch (e) { return failFrom(e); }
}

const OPS = {
  "edition.save": adminSaveEdition,
  "category.save": adminSaveCategory,
  "category.duplicate": adminDuplicateCategory,
  "category.reorder": adminReorder,
  "category.delete": adminDeleteCategory,
  "nominee.save": adminSaveNominee,
  "nominee.bulk": adminSaveNomineesBulk,
  "nominee.delete": adminDeleteNominee,
  "voters.add": adminAddVoters,
  "voter.revoke": adminRevokeVoter,
  "voter.renew": adminRenewVoter,
} as const;

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const b = await body(req);
    const op = OPS[b.op as keyof typeof OPS];
    if (!op) return fail("Opération inconnue.");
    const result = await op(b).catch(error => {
      if (b.op === "nominee.bulk") {
        console.error(
          "[Awards] Erreur de nomination groupée",
          error instanceof Error
            ? error.message
            : "Erreur inconnue"
        );
      }

      throw error;
    });
    try { revalidatePath("/awards"); } catch { /* sans effet hors requête */ }
    return json({ ok: true, result: result ?? null });
  } catch (e) { return failFrom(e); }
}
