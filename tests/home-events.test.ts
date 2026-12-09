import { BUILTIN_EVENTS, HomeInputError, activeEvent, birthdayInWeek, eventState, isoWeekOf, parisDay, parseEventInput, parsePlanInput, safeHref, spotlightArchive, spotlightFor, type HomeEvent, type SpotlightMember } from "../lib/home/events";

const ev = (p: Partial<HomeEvent>): HomeEvent => ({ ...BUILTIN_EVENTS[0], id: 1, ...p });
const t = (s: string) => Date.parse(s);

describe("événement à la une", () => {
  it("Awards intégrés : tout décembre 2026 à l'heure de Paris", () => {
    expect(activeEvent(BUILTIN_EVENTS, t("2026-11-30T22:59:00Z"))).toBeNull();
    expect(activeEvent(BUILTIN_EVENTS, t("2026-11-30T23:00:00Z"))?.slug).toBe("awards-2026");
    expect(activeEvent(BUILTIN_EVENTS, t("2026-12-31T22:59:59Z"))?.slug).toBe("awards-2026");
    expect(activeEvent(BUILTIN_EVENTS, t("2026-12-31T23:00:00Z"))).toBeNull();
  });
  it("priorité la plus haute, événements désactivés ignorés", () => {
    const list = [ev({ slug: "a", priority: 10 }), ev({ slug: "b", priority: 50 }), ev({ slug: "c", priority: 99, enabled: false })];
    expect(activeEvent(list, t("2026-12-10T12:00:00Z"))?.slug).toBe("b");
    expect(eventState(list[2], t("2026-12-10T12:00:00Z"))).toBe("off");
    expect(eventState(list[0], t("2027-02-01T00:00:00Z"))).toBe("past");
  });
});

describe("validation de l'administration", () => {
  const base = { title: "Soirée quiz", startsAt: "2026-12-20T20:00:00Z", endsAt: "2026-12-21T01:00:00Z" };
  it("accepte un événement complet et normalise", () => {
    const e = parseEventInput({ ...base, buttons: [{ label: "Participer", href: "/jeux" }, { label: "", href: "" }] });
    expect(e.slug).toBe("soiree-quiz");
    expect(e.buttons).toEqual([{ label: "Participer", href: "/jeux" }]);
    expect(e.kind).toBe("custom");
  });
  it("refuse les liens dangereux et les dates inversées", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("http://site.fr")).toBeNull();
    expect(safeHref("https://site.fr/a")).toBe("https://site.fr/a");
    expect(() => parseEventInput({ ...base, buttons: [{ label: "x", href: "javascript:alert(1)" }] })).toThrow(HomeInputError);
    expect(() => parseEventInput({ ...base, endsAt: base.startsAt })).toThrow(HomeInputError);
    expect(() => parseEventInput({ ...base, imageUrl: "data:image/png;base64,AAA" })).toThrow(HomeInputError);
  });
  it("programmation : membre connu et dates dans l'ordre", () => {
    const known = new Set([5]);
    expect(parsePlanInput({ memberId: 5, startsOn: "2027-01-04", endsOn: "2027-01-10" }, known).memberId).toBe(5);
    expect(() => parsePlanInput({ memberId: 9, startsOn: "2027-01-04" }, known)).toThrow(HomeInputError);
    expect(() => parsePlanInput({ memberId: 5, startsOn: "2027-01-10", endsOn: "2027-01-04" }, known)).toThrow(HomeInputError);
  });
});

describe("Otaku mis à l'honneur", () => {
  const m = (id: number, birthday: string, bio = "bio"): SpotlightMember => ({ id, birthday, bio, animeChar: `/a${id}.jpg`, photo: "" });
  const members = [m(1, "21 juin"), m(2, "01 Août"), m(3, "10 décembre"), m(4, "3 janvier", "")];

  it("semaine ISO et jour de Paris", () => {
    expect(isoWeekOf("2026-12-09")).toEqual({ week: 50, year: 2026, monday: "2026-12-07", sunday: "2026-12-13" });
    expect(isoWeekOf("2027-01-01").week).toBe(53);
    expect(parisDay(t("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
  it("anniversaire dans la semaine, y compris au passage d'année", () => {
    expect(birthdayInWeek("10 décembre", "2026-12-07")).toBe("2026-12-10");
    expect(birthdayInWeek("1 janvier", "2026-12-28")).toBe("2027-01-01");
    expect(birthdayInWeek("21 juin", "2026-12-07")).toBeNull();
    expect(birthdayInWeek("29 février", "2027-02-22")).toBe("2027-02-28");
  });
  it("programmation, puis anniversaire, puis tirage stable", () => {
    const plan = { id: 1, memberId: 2, startsOn: "2026-12-08", endsOn: "2026-12-09", headline: "Le roi", note: "" };
    expect(spotlightFor("2026-12-09", members, [plan])).toMatchObject({ memberId: 2, reason: "programme", headline: "Le roi" });
    expect(spotlightFor("2026-12-11", members, [plan])).toMatchObject({ memberId: 3, reason: "anniversaire", birthday: "2026-12-10" });
    const a = spotlightFor("2027-03-03", members), b = spotlightFor("2027-03-05", members);
    expect(a?.reason).toBe("tirage");
    expect(a?.memberId).toBe(b?.memberId);
    expect(a?.memberId).not.toBe(4); // fiche sans biographie : jamais tirée
  });
  it("une programmation d'un membre inconnu est ignorée", () => {
    expect(spotlightFor("2026-12-09", members, [{ id: 2, memberId: 99, startsOn: "2026-12-01", endsOn: "2026-12-31", headline: "", note: "" }])?.memberId).toBe(3);
  });
  it("archives : semaines terminées seulement, sans doublon", () => {
    const arch = spotlightArchive("2026-12-09", members, [], 8, "2026-01-01");
    expect(arch.length).toBeGreaterThan(0);
    expect(arch.every((s) => s.endsOn < "2026-12-09")).toBe(true);
    expect(new Set(arch.map((s) => `${s.memberId}:${s.startsOn}`)).size).toBe(arch.length);
  });
  it("archives : aucun tirage inventé avant le lancement, programmations réelles gardées", () => {
    expect(spotlightArchive("2026-12-09", members, [], 8)).toEqual([]);
    const plan = { id: 9, memberId: 2, startsOn: "2026-11-16", endsOn: "2026-11-22", headline: "", note: "" };
    expect(spotlightArchive("2026-12-09", members, [plan], 8).map((s) => s.reason)).toEqual(["programme"]);
  });
});
