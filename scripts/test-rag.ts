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

// 4. Verify all 5 grounded answer modes synthesize structured payloads
const modes: AnswerMode[] = ['explain', 'steps', 'diagram', 'flashcards', 'quiz'];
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
  if (mode === 'steps') assert.ok(ans.steps && ans.steps.length >= 2);
  if (mode === 'diagram') assert.ok(ans.diagram && ans.diagram.nodes.length >= 2);
  if (mode === 'flashcards') assert.ok(ans.flashcards && ans.flashcards.length >= 2);
  if (mode === 'quiz') assert.ok(ans.quiz && ans.quiz.length >= 1);
}
console.log('✓ All 5 grounded answer modes generate valid structured blocks');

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

// 6. Verify honest out-of-scope handling (no false-positive citations)
const offTopicQueries = [
  'zxqvblarg quantum espresso recipe 999',
  'black holes',
  'world war 2',
  'acid rain',
  'human heart',
  'how does a car work',
  'quantum banana orbit',
];
for (const q of offTopicQueries) {
  const r = retrieveChunks({ chapters: CURATED_CHAPTERS, query: q, standard: 5, subjectSlug: 'all' });
  assert.equal(r.confidence, 'low', `"${q}" should be low confidence`);
  assert.equal(r.ranked.length, 0, `"${q}" should return no ranked chunks`);
  assert.equal(r.citations.length, 0, `"${q}" should return no citations`);
}

// Legacy false-positive stem check: digestive system must route to Class 5 Digestion, not Solar System
const rDig = retrieveChunks({
  chapters: CURATED_CHAPTERS,
  query: 'explain digestive system',
  standard: 5,
  subjectSlug: 'all',
});
assert.equal(rDig.citations[0]?.chapterId, 'c5-sci-2', 'Digestive system should match Food & Human Digestion');

// Legacy modes (story/analogy) normalize safely to explain without fabricating content
const ansLegacy = synthesizeLocalAnswer({
  question: 'Explain digestive system',
  mode: 'story',
  standard: 5,
  retrieval: rDig,
  chapters: CURATED_CHAPTERS,
});
assert.equal(ansLegacy.mode, 'explain');
assert.equal(ansLegacy.story, undefined);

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
