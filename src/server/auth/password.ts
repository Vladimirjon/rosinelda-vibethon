import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Parámetros de OWASP: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
const options = { N: 32_768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const scheme = `scrypt$${options.N}$${options.r}$${options.p}`;
const keyLength = 32;
const saltLength = 16;

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(saltLength);
  const key = await deriveKey(password, salt);
  return `${scheme}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash?: string) {
  const [algorithm, cost, block, parallel, saltHex, keyHex, extra] =
    storedHash?.split("$") ?? [];
  const valid =
    [algorithm, cost, block, parallel].join("$") === scheme &&
    extra === undefined &&
    /^[0-9a-f]{32}$/.test(saltHex) &&
    /^[0-9a-f]{64}$/.test(keyHex);

  // Una cuenta inexistente también consume una derivación.
  const salt = valid ? Buffer.from(saltHex, "hex") : Buffer.alloc(saltLength);
  const key = await deriveKey(password, salt);
  return valid && timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}
