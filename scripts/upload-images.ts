import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { put } from "@vercel/blob";

const outputUrl = new URL(
  "../src/server/db/product-images.json",
  import.meta.url,
);

async function main() {
  const folder = process.argv[2]?.trim();
  if (!folder) {
    throw new Error(
      "Indica la carpeta con los archivos .webp. Ejemplo: pnpm images:upload ./ruta/a/fotos",
    );
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new Error("Define BLOB_READ_WRITE_TOKEN en el entorno.");
  }

  const entries = await readdir(folder, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".webp"))
    .map((entry) => entry.name)
    .filter((name) => name.length > ".webp".length)
    .sort((a, b) => a.localeCompare(b));

  if (files.length === 0) {
    throw new Error("No se encontraron archivos .webp en la carpeta indicada.");
  }

  const images: Record<string, string> = {};
  for (const file of files) {
    const slug = file.slice(0, -".webp".length);
    const body = await readFile(join(folder, file));
    const blob = await put(`productos/${slug}.webp`, body, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "image/webp",
      token,
    }).catch(() => {
      // El mensaje del SDK no se muestra: podría incluir datos del acceso.
      throw new Error(`No se pudo subir ${file}.`);
    });
    images[slug] = blob.url;
  }

  await writeFile(outputUrl, `${JSON.stringify(images, null, 2)}\n`, "utf8");
  console.log(
    `Subidas ${files.length} imágenes a Vercel Blob y actualizado src/server/db/product-images.json.`,
  );
}

main().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "No se pudieron subir las imágenes a Vercel Blob.",
  );
  process.exitCode = 1;
});
