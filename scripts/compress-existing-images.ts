/**
 * Recompress existing local movie/product images (uploads/ + public/upload/).
 * Converts static images to WebP ≤1200px and updates DB URLs when the path changes.
 *
 * Usage: npx tsx scripts/compress-existing-images.ts
 */
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { readdir, readFile, writeFile, unlink, stat } from 'fs/promises';
import { basename, extname, join, normalize } from 'path';
import { PrismaClient } from '@prisma/client';
import {
  compressImageBuffer,
  isCompressibleImageExt,
} from '../src/lib/compress-image';

config({ path: '.env' });
config({ path: '.env.local', override: true });

const prisma = new PrismaClient();
const ROOT = process.cwd();

type Ref = {
  table: 'movie' | 'product';
  id: number;
  field: 'image';
  url: string;
};

function parseLocalImage(url: string): {
  dir: 'uploads' | 'public/upload';
  filename: string;
  storedPrefix: string;
} | null {
  if (!url || /^https?:\/\//i.test(url)) return null;

  let path = url.trim();
  if (path.startsWith('/api/files/')) {
    return {
      dir: 'uploads',
      filename: path.replace('/api/files/', ''),
      storedPrefix: '/api/files/',
    };
  }
  if (path.startsWith('/upload/')) {
    return {
      dir: 'public/upload',
      filename: path.replace('/upload/', ''),
      storedPrefix: '/upload/',
    };
  }
  // Bare filename — prefer uploads/, fall back to public/upload
  const bare = path.replace(/^\//, '');
  if (existsSync(join(ROOT, 'uploads', bare))) {
    return { dir: 'uploads', filename: bare, storedPrefix: '/api/files/' };
  }
  if (existsSync(join(ROOT, 'public', 'upload', bare))) {
    return {
      dir: 'public/upload',
      filename: bare,
      storedPrefix: '/upload/',
    };
  }
  return null;
}

async function listImageFiles(absDir: string): Promise<string[]> {
  if (!existsSync(absDir)) return [];
  const names = await readdir(absDir);
  return names.filter((n) => isCompressibleImageExt(extname(n)));
}

async function compressOneFile(
  absPath: string
): Promise<{ newPath: string; savedBytes: number; skipped: boolean } | null> {
  const before = await stat(absPath);
  const input = await readFile(absPath);
  const compressed = await compressImageBuffer(input);

  const dir = absPath.slice(0, absPath.length - basename(absPath).length);
  const base = basename(absPath, extname(absPath));
  const newName = `${base}.${compressed.ext}`;
  const newPath = join(dir, newName);

  // No meaningful win — leave as-is (same ext + not much smaller)
  if (
    compressed.ext === extname(absPath).slice(1).toLowerCase() &&
    compressed.buffer.length >= before.size * 0.92
  ) {
    return { newPath: absPath, savedBytes: 0, skipped: true };
  }

  if (newPath === absPath) {
    await writeFile(absPath, compressed.buffer);
  } else {
    await writeFile(newPath, compressed.buffer);
    if (existsSync(absPath)) {
      await unlink(absPath);
    }
  }

  const after = compressed.buffer.length;
  return {
    newPath,
    savedBytes: Math.max(0, before.size - after),
    skipped: false,
  };
}

function toStoredUrl(
  dir: 'uploads' | 'public/upload',
  filename: string
): string {
  if (dir === 'uploads') return `/api/files/${filename}`;
  return `/upload/${filename}`;
}

async function main() {
  const refs: Ref[] = [];

  const movies = await prisma.movie.findMany({
    where: { image: { not: null } },
    select: { id: true, image: true },
  });
  for (const m of movies) {
    if (m.image) {
      refs.push({ table: 'movie', id: m.id, field: 'image', url: m.image });
    }
  }

  const products = await prisma.product.findMany({
    where: { image: { not: null } },
    select: { id: true, image: true },
  });
  for (const p of products) {
    if (p.image) {
      refs.push({ table: 'product', id: p.id, field: 'image', url: p.image });
    }
  }

  console.log(
    `DB refs: ${movies.length} movies, ${products.length} products with images`
  );

  const urlByFile = new Map<string, Ref[]>();
  const addRef = (absKey: string, ref: Ref) => {
    const list = urlByFile.get(absKey) || [];
    list.push(ref);
    urlByFile.set(absKey, list);
  };

  for (const ref of refs) {
    const parsed = parseLocalImage(ref.url);
    if (!parsed) continue;
    const abs = join(ROOT, parsed.dir, parsed.filename);
    if (!existsSync(abs)) {
      console.warn(`Missing file for ${ref.table} ${ref.id}: ${ref.url}`);
      continue;
    }
    addRef(abs, ref);
  }

  // Also compress orphan files in both folders
  for (const rel of ['uploads', join('public', 'upload')] as const) {
    const absDir = join(ROOT, rel);
    for (const name of await listImageFiles(absDir)) {
      const abs = join(absDir, name);
      if (!urlByFile.has(abs)) {
        urlByFile.set(abs, []);
      }
    }
  }

  let compressed = 0;
  let skipped = 0;
  let savedTotal = 0;
  let updatedRows = 0;

  const publicUploadRoot = normalize(join(ROOT, 'public', 'upload'));

  for (const [absPath, linked] of urlByFile) {
    const beforeName = basename(absPath);
    const normalized = normalize(absPath);
    const dirRel: 'uploads' | 'public/upload' = normalized.startsWith(
      publicUploadRoot
    )
      ? 'public/upload'
      : 'uploads';

    try {
      const result = await compressOneFile(absPath);
      if (!result) continue;

      if (result.skipped) {
        skipped += 1;
        console.log(`skip  ${beforeName}`);
        continue;
      }

      compressed += 1;
      savedTotal += result.savedBytes;
      const newName = basename(result.newPath);
      const newUrl = toStoredUrl(dirRel, newName);
      console.log(
        `ok    ${beforeName} → ${newName} (−${Math.round(result.savedBytes / 1024)} KB)`
      );

      if (newName !== beforeName) {
        for (const ref of linked) {
          if (ref.table === 'movie') {
            await prisma.movie.update({
              where: { id: ref.id },
              data: { image: newUrl },
            });
          } else {
            await prisma.product.update({
              where: { id: ref.id },
              data: { image: newUrl },
            });
          }
          updatedRows += 1;
        }

        // Rewrite any other DB rows that still point at the old path
        const oldVariants = [
          `/api/files/${beforeName}`,
          `/upload/${beforeName}`,
          beforeName,
        ];
        for (const old of oldVariants) {
          const m = await prisma.movie.updateMany({
            where: { image: old },
            data: { image: newUrl },
          });
          const p = await prisma.product.updateMany({
            where: { image: old },
            data: { image: newUrl },
          });
          updatedRows += m.count + p.count;
        }
      }
    } catch (err) {
      console.error(`fail  ${beforeName}:`, err);
    }
  }

  console.log(
    `\nDone. compressed=${compressed} skipped=${skipped} saved≈${Math.round(savedTotal / 1024)} KB dbUpdates=${updatedRows}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
