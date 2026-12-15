/**
 * Builds the local 384-dim vector store (`.data/vector-store.json`) for all
 * curated Class 1–12 chapters, exports the NCERT catalog JSON for
 * `scripts/ingest-ncert.py`, and optionally writes batched SQL seed files
 * (`--sql-dir`) for loading into Supabase pgvector via SQL editor or connector.
 *
 * Usage:
 *   npx tsx scripts/ingest-curated.ts
 *   npx tsx scripts/ingest-curated.ts --sync-supabase
 *   npx tsx scripts/ingest-curated.ts --sql-dir .data/seed-sql
 *   npx tsx scripts/ingest-curated.ts --export-catalog scripts/ncert-catalog.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { CURATED_CHAPTERS } from '../src/data/textbooks';
import { NCERT_CATALOG } from '../src/data/ncert-catalog';
import { chunkChapter } from '../src/lib/rag/chunker';
import { embedHash384, toPgVectorLiteral } from '../src/lib/rag/embeddings';
import { syncCuratedVectors } from '../src/lib/rag/vector-store';

function sqlStr(val: string | null | undefined): string {
  if (val == null) return 'null';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function hashSeedPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const args = process.argv.slice(2);
  const doSync = args.includes('--sync-supabase');
  const sqlDirIdx = args.indexOf('--sql-dir');
  const sqlDir = sqlDirIdx >= 0 ? args[sqlDirIdx + 1] : null;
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

  if (doSync || (!sqlDir && !catPath)) {
    const res = await syncCuratedVectors({ rebuild: true });
    console.log('Vector sync complete:', JSON.stringify(res, null, 2));
  }

  if (sqlDir) {
    await fs.mkdir(sqlDir, { recursive: true });

    // 1. Seed developer demo account + ncert_books catalog
    const devPw = hashSeedPassword(process.env.DEVELOPER_DEFAULT_PASSWORD?.trim() || 'dev12345');
    const devSql = `insert into public.students (id, name, email, password_hash, role, standard, board, preferred_mode, preferred_model, is_demo)
values ('demo-developer', 'Bookspark Developer', 'dev@bookspark.edu', ${sqlStr(devPw)}, 'developer', 10, 'CBSE / NCERT', 'explain', 'auto', true)
on conflict (id) do update set role = 'developer';\n`;

    const bookRows = NCERT_CATALOG.map(
      (b) =>
        `(${sqlStr(b.code)}, ${b.standard}, ${sqlStr(b.subjectSlug)}, ${sqlStr(b.ncertSubject)}, ${sqlStr(b.title)}, ${sqlStr(b.medium)}, ${sqlStr(b.edition)}, ${sqlStr(b.stream ?? null)}, ${b.part ?? 'null'}, ${b.chapterCount}, ${sqlStr(b.textbookUrl)}, ${sqlStr(b.zipUrl)})`
    );
    const catalogSql = `insert into public.ncert_books (code, standard, subject_slug, ncert_subject, title, medium, edition, stream, part, chapter_count, textbook_url, zip_url)
values
${bookRows.join(',\n')}
on conflict (code) do update set
  standard = excluded.standard,
  subject_slug = excluded.subject_slug,
  ncert_subject = excluded.ncert_subject,
  title = excluded.title,
  medium = excluded.medium,
  edition = excluded.edition,
  stream = excluded.stream,
  part = excluded.part,
  chapter_count = excluded.chapter_count,
  textbook_url = excluded.textbook_url,
  zip_url = excluded.zip_url,
  updated_at = now();\n`;

    await fs.writeFile(path.join(sqlDir, '01_dev_and_catalog.sql'), devSql + '\n' + catalogSql, 'utf-8');

    // 2. Seed textbook_chunks with 384-dim embeddings in batches of 15 (~55 KB each)
    const batchSize = 15;
    let fileNum = 2;
    for (let i = 0; i < allChunks.length; i += batchSize) {
      const slice = allChunks.slice(i, i + batchSize);
      const values = slice.map((c) => {
        const textForEmbed = `${c.chapterTitle} — ${c.sectionHeading}. ${c.text} ${c.keywords.slice(0, 12).join(' ')}`;
        const vec = embedHash384(textForEmbed);
        const lit = toPgVectorLiteral(vec);
        const tokens = c.text.split(/\s+/).filter(Boolean).length;
        const meta = JSON.stringify({
          chapterTitle: c.chapterTitle,
          bookTitle: c.bookTitle,
          sectionHeading: c.sectionHeading,
          keywords: c.keywords.slice(0, 20),
        });
        return `(${sqlStr(c.id)}, ${sqlStr(c.chapterId)}, ${sqlStr(c.sectionId)}, null, null, ${c.standard}, ${sqlStr(c.subjectSlug)}, ${c.page}, ${c.chunkIndex}, ${sqlStr(c.text)}, '${lit}'::vector(384), 'local/hash-384', 'curated', ${tokens}, ${sqlStr(meta)}::jsonb)`;
      });
      const sql = `insert into public.textbook_chunks (id, chapter_id, section_id, book_code, uploaded_by, standard, subject_slug, page, chunk_index, content, embedding, embedding_model, source, token_count, metadata)
values
${values.join(',\n')}
on conflict (id) do update set
  content = excluded.content,
  embedding = excluded.embedding,
  embedding_model = excluded.embedding_model,
  token_count = excluded.token_count,
  metadata = excluded.metadata;\n`;
      const fname = `${String(fileNum).padStart(2, '0')}_chunks_${i + 1}_${i + slice.length}.sql`;
      await fs.writeFile(path.join(sqlDir, fname), sql, 'utf-8');
      fileNum += 1;
    }
    console.log(`Wrote ${fileNum - 1} SQL batch files into ${sqlDir}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
