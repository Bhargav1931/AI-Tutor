/**
 * Builds the local 384-dim hybrid vector store (`.data/vector-store.json`) for all
 * curated Class 1–12 chapters, exports the NCERT catalog JSON for
 * `scripts/ingest-ncert.py`, and optionally syncs to PostgreSQL when `DATABASE_URL`
 * (or `POSTGRES_URL`) is set.
 *
 * Usage:
 *   npx tsx scripts/ingest-curated.ts
 *   npx tsx scripts/ingest-curated.ts --export-catalog scripts/ncert-catalog.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { CURATED_CHAPTERS } from '../src/data/textbooks';
import { NCERT_CATALOG } from '../src/data/ncert-catalog';
import { NCERT_TOTAL_CHAPTERS } from '../src/data/ncert-chapters';
import { chunkChapter } from '../src/lib/rag/chunker';
import { syncCuratedVectors } from '../src/lib/rag/vector-store';
import { runAutoSetupSeed } from '../src/lib/store';

async function main() {
  const args = process.argv.slice(2);
  const catIdx = args.indexOf('--export-catalog');
  const catPath = catIdx >= 0 ? args[catIdx + 1] : null;

  if (catPath) {
    await fs.mkdir(path.dirname(catPath), { recursive: true });
    await fs.writeFile(catPath, JSON.stringify(NCERT_CATALOG, null, 2) + '\n', 'utf-8');
    console.log(`Exported ${NCERT_CATALOG.length} NCERT Class 1–12 books -> ${catPath}`);
  }

  const allChunks = CURATED_CHAPTERS.flatMap(chunkChapter);
  console.log(
    `Loaded ${CURATED_CHAPTERS.length} curated chapters -> ${allChunks.length} chunks across Classes 1–12.`
  );

  if (!catPath || args.includes('--sync')) {
    const seed = await runAutoSetupSeed();
    if (seed.ok) {
      console.log(
        `Seeded PostgreSQL catalog: ${NCERT_CATALOG.length} NCERT books / ${NCERT_TOTAL_CHAPTERS} chapters.`
      );
    }
    const res = await syncCuratedVectors({ rebuild: true });
    console.log('Vector sync complete:', JSON.stringify(res, null, 2));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
