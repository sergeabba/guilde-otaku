jest.mock("../lib/awards/members", () => ({
  awardsMembers: async () => [
    { id: 1, name: "Luffy", first: "Luffy", rank: "Empereur", romaji: "Luffy", accent: "#d7332b", anime: null, real: null, animePos: "50% 20%", realPos: "50% 20%", animeZoom: 1, realZoom: 1, series: null, awards: [] },
  ],
}));

import { planUpload } from "../lib/admin-upload";
import { classifyVoiceFile } from "../lib/awards/voice-extract";
import { memoryStore } from "../lib/awards/store";
import { adminSaveCategory, adminSaveEdition, adminSaveNominee, publicAwards } from "../lib/awards/server";

describe("Notes vocales des Awards", () => {
  test("planUpload accepte les formats audio pour kind=voice et refuse vidéos/images/trop lourds", () => {
    const mp3 = planUpload({ kind: "voice", contentType: "audio/mpeg", size: 512_000, memberId: 0, memberName: "Clash minuit" }, 1000);
    expect("path" in mp3 && mp3.path.startsWith("awards-voices/")).toBe(true);

    const opus = planUpload({ kind: "voice", contentType: "audio/ogg; codecs=opus", size: 120_000, memberId: 0, memberName: "Discord" }, 1000);
    expect("path" in opus && opus.path.endsWith(".ogg")).toBe(true);

    const m4a = planUpload({ kind: "voice", contentType: "audio/mp4", size: 120_000, memberId: 0, memberName: "WhatsApp" }, 1000);
    expect("path" in m4a && m4a.path.endsWith(".m4a")).toBe(true);

    const videoRejected = planUpload({ kind: "voice", contentType: "video/mp4", size: 500_000, memberId: 0, memberName: "Video" }, 1000);
    expect("error" in videoRejected).toBe(true);

    const tooBig = planUpload({ kind: "voice", contentType: "audio/mpeg", size: 25 * 1024 * 1024, memberId: 0, memberName: "Lourd" }, 1000);
    expect("error" in tooBig).toBe(true);
  });

  test("classifyVoiceFile reconnaît audio et vidéo et rejette les formats invalides", () => {
    const make = (name: string, type: string, size = 1024) => ({ name, type, size } as File);
    expect(classifyVoiceFile(make("vocal.mp3", "audio/mpeg"))).toEqual({ kind: "audio", ext: "mp3" });
    expect(classifyVoiceFile(make("whatsapp.opus", "audio/opus"))).toEqual({ kind: "audio", ext: "opus" });
    expect(classifyVoiceFile(make("capture.mp4", "video/mp4"))).toEqual({ kind: "video", ext: "mp4" });
    expect(classifyVoiceFile(make("iphone.mov", "video/quicktime"))).toEqual({ kind: "video", ext: "mov" });
    expect(classifyVoiceFile(make("clip.webm", "video/webm"))).toEqual({ kind: "video", ext: "webm" });
    expect("error" in classifyVoiceFile(make("image.png", "image/png"))).toBe(true);
  });

  test("adminSaveNominee autorise une note vocale sans membre, avec membre, et plusieurs notes par membre", async () => {
    const store = memoryStore();
    const ed = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards 2026", status: "draft" }, store);
    const cat = await adminSaveCategory({
      editionId: ed.id, slug: "note-vocale-de-l-annee", title: "Meilleure note vocale",
      question: "Quelle est la meilleure note vocale ?", kind: "single", status: "draft",
    }, store);

    const withoutMember = await adminSaveNominee({
      categoryId: cat.id,
      kind: "music",
      memberIds: [],
      title: "Vocale anonyme",
      linkUrl: `/api/awards/voice?path=awards-voices/anon_1.mp3&cat=${cat.id}`,
    }, store);
    expect(withoutMember.memberIds).toEqual([]);

    const note1 = await adminSaveNominee({
      categoryId: cat.id,
      kind: "music",
      memberIds: [1],
      title: "Cri de guerre",
      linkUrl: `/api/awards/voice?path=awards-voices/cri_1.mp3&cat=${cat.id}`,
    }, store);
    const note2 = await adminSaveNominee({
      categoryId: cat.id,
      kind: "music",
      memberIds: [1],
      title: "Rire de minuit",
      linkUrl: `/api/awards/voice?path=awards-voices/rire_2.mp3&cat=${cat.id}`,
    }, store);
    expect(note1.id).not.toBe(note2.id);

    // Modification sans recréer
    const updated = await adminSaveNominee({
      categoryId: cat.id,
      id: note1.id,
      kind: "music",
      memberIds: [1],
      title: "Cri de guerre (version longue)",
      linkUrl: `/api/awards/voice?path=awards-voices/cri_1.mp3&cat=${cat.id}`,
    }, store);
    expect(updated.id).toBe(note1.id);
    expect(updated.title).toBe("Cri de guerre (version longue)");

    // Confidentialité : tant que la catégorie est draft/hidden, rien n'est public
    await store.saveEdition({ id: ed.id, status: "nominations" });
    const pubDraft = await publicAwards("awards-2026", store);
    expect(pubDraft.categories).toHaveLength(0);

    await store.saveCategory({ id: cat.id, editionId: ed.id, status: "nominations" });
    const pubVisible = await publicAwards("awards-2026", store);
    expect(pubVisible.categories[0].nominees).toHaveLength(3);
  });
});
