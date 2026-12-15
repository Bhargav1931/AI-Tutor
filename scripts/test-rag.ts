import assert from 'node:assert/strict';
import { CURATED_CHAPTERS } from '../src/data/textbooks';
import { chunkChapter, parseUploadedTextToChapter } from '../src/lib/rag/chunker';
import { retrieveChunks } from '../src/lib/rag/retriever';
import { synthesizeLocalAnswer } from '../src/lib/rag/synthesizer';
import type { AnswerMode } from '../src/types';

// 1. Verify every standard 1..12 has chapters
for (let s = 1; s <= 12; s++) {
  const count = CURATED_CHAPTERS.filter((c) => c.standard === s).length;
  assert.ok(count >= 3, `Expected >= 3 chapters for Class ${s}, got ${count}`);
}
console.log(`✓ Curated curriculum covers all 12 standards (${CURATED_CHAPTERS.length} chapters)`);

// 2. Verify chunking produces chunks with valid metadata
const totalChunks = CURATED_CHAPTERS.reduce((sum, ch) => sum + chunkChapter(ch).length, 0);
assert.ok(totalChunks >= CURATED_CHAPTERS.length, 'Expected >= 1 chunk per chapter');
console.log(`✓ Chunker generated ${totalChunks} indexed chunks`);

// 3. Verify standard-aware retrieval picks matching class textbook for same topic
const r4 = retrieveChunks({
  chapters: CURATED_CHAPTERS,
  query: 'how do green leaves make food using photosynthesis',
  standard: 4,
  subjectSlug: 'science',
});
assert.equal(r4.citations[0]?.standard, 4, 'Class 4 query should prioritize Class 4 photosynthesis');
assert.equal(r4.confidence, 'high');

const r10 = retrieveChunks({
  chapters: CURATED_CHAPTERS,
  query: 'three events of photosynthesis photolysis chlorophyll',
  standard: 10,
  subjectSlug: 'science',
});
assert.equal(r10.citations[0]?.standard, 10, 'Class 10 query should prioritize Class 10 photosynthesis');

const r11 = retrieveChunks({
  chapters: CURATED_CHAPTERS,
  query: 'photosynthesis calvin cycle rubisco thylakoid',
  standard: 11,
  subjectSlug: 'biology',
});
assert.equal(r11.citations[0]?.standard, 11, 'Class 11 query should prioritize Class 11 photosynthesis');
console.log('✓ Standard-aware retrieval routes Class 4 / 10 / 11 photosynthesis accurately');

// 4. Verify all 7 answer modes synthesize structured payloads
const modes: AnswerMode[] = ['explain', 'story', 'steps', 'diagram', 'flashcards', 'quiz', 'analogy'];
for (const mode of modes) {
  const ans = synthesizeLocalAnswer({
    question: 'Explain pressure and why sharp knives cut easily',
    mode,
    standard: 8,
    retrieval: retrieveChunks({
      chapters: CURATED_CHAPTERS,
      query: 'why sharp knives cut pressure force area',
      standard: 8,
      subjectSlug: 'science',
    }),
    chapters: CURATED_CHAPTERS,
  });
  assert.equal(ans.grounded, true, `Mode ${mode} should be grounded`);
  assert.equal(ans.mode, mode);
  if (mode === 'story') assert.ok(ans.story && ans.story.beats.length >= 3);
  if (mode === 'steps') assert.ok(ans.steps && ans.steps.length >= 2);
  if (mode === 'diagram') assert.ok(ans.diagram && ans.diagram.nodes.length >= 3);
  if (mode === 'flashcards') assert.ok(ans.flashcards && ans.flashcards.length >= 2);
  if (mode === 'quiz') assert.ok(ans.quiz && ans.quiz.length >= 2);
  if (mode === 'analogy') assert.ok(ans.analogies && ans.analogies.analogies.length >= 2);
}
console.log('✓ All 7 adaptive answer modes generate valid structured blocks');

// 5. Verify uploaded custom chapter parsing & immediate retrieval
const uploaded = parseUploadedTextToChapter({
  title: 'Solar Eclipse Notes',
  bookTitle: 'My Astronomy Notebook',
  subjectSlug: 'science',
  standard: 8,
  fileName: 'eclipse.md',
  userId: 'usr_test',
  rawText: `# What is a Solar Eclipse\nA solar eclipse happens when the Moon moves directly between the Sun and Earth, casting an umbra shadow.\nUmbra: The darkest central part of the Moon's shadow during a total solar eclipse.\n- Never stare at a solar eclipse without certified ISO solar glasses.`,
});
const withUpload = [...CURATED_CHAPTERS, uploaded];
const rUp = retrieveChunks({
  chapters: withUpload,
  query: 'what is the umbra in a solar eclipse',
  standard: 8,
});
assert.equal(rUp.citations[0]?.chapterId, uploaded.id, 'Uploaded chapter should be immediately retrieved');
console.log('✓ Uploaded chapter parses headings/terms and retrieves at rank #1');

// 6. Verify honest out-of-scope handling
const rOos = retrieveChunks({
  chapters: CURATED_CHAPTERS,
  query: 'zxqvblarg quantum espresso recipe 999',
  standard: 8,
});
const ansOos = synthesizeLocalAnswer({
  question: 'zxqvblarg quantum espresso recipe 999',
  mode: 'explain',
  standard: 8,
  retrieval: rOos,
  chapters: CURATED_CHAPTERS,
});
assert.equal(ansOos.grounded, false, 'Unmatched query must report grounded=false');
console.log('✓ Out-of-scope query fails honestly without hallucinating citations');

console.log('\nAll RAG pipeline checks passed!');
