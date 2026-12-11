import { webcrypto } from "crypto";
import { randomSecret } from "../app/admin-ui/SecretGenerator";

beforeAll(() => { if (!globalThis.crypto) Object.defineProperty(globalThis, "crypto", { value: webcrypto }); });

describe("randomSecret", () => {
  it("donne 64 caractères base64url, assez long pour toutes les variables", () => {
    const s = randomSecret();
    expect(s).toHaveLength(64);
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it("change à chaque appel", () => {
    expect(new Set(Array.from({ length: 20 }, () => randomSecret())).size).toBe(20);
  });
});
