/**
 * Copies uploaded photos and PDFs between Supabase Storage and a folder. Used by backup.sh and restore.sh.
 *
 *   tsx scripts/backup-files.mts download <folder>
 *   tsx scripts/backup-files.mts upload <folder>    skips files that are already there
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { listUploads, readUpload, restoreUpload } from "../lib/storage";

const [command, folder] = process.argv.slice(2);
if (!folder || (command !== "download" && command !== "upload")) {
  console.error("Usage: tsx scripts/backup-files.mts download|upload <folder>");
  process.exit(1);
}

if (command === "download") {
  const keys = await listUploads();
  for (const key of keys) {
    const file = await readUpload(key);
    if (!file) throw new Error(`Could not download ${key}`);
    const target = path.join(folder, key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, new Uint8Array(await new Response(file.body).arrayBuffer()));
  }
  console.log(`Downloaded ${keys.length} uploaded files.`);
} else {
  const names = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = names.filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
  let added = 0;
  for (const file of files) {
    const key = path.relative(folder, file).split(path.sep).join("/");
    if (await restoreUpload(key, await readFile(file))) added++;
  }
  console.log(`Uploaded ${added} files; ${files.length - added} were already there.`);
}
