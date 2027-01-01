import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  audit, buildOutputs, cachedTranslation, sourceHash, validateTranslation,
} from './translate-vi.mjs';

const question = {
  question_id: '1.1.01-001',
  question_text: 'Was ist bei 50 km/h zu beachten?',
  options: [
    { letter: 'A.', text: 'Den Abstand zum [roten Pkw] vergrößern' },
    { letter: 'B.', text: 'Bei 50 km/h bremsen' },
  ],
  comment: 'Halten Sie bei 50 km/h einen Abstand von 25 m.',
  correct_answers: [{ letter: 'A.', text: 'Den Abstand zum [roten Pkw] vergrößern' }],
  local_image_paths: ['images/example.png'],
};
const translation = {
  question_text: 'Cần chú ý điều gì khi chạy với tốc độ 50 km/h?',
  options: [
    { letter: 'A.', text: 'Tăng khoảng cách với [ô tô màu đỏ]' },
    { letter: 'B.', text: 'Phanh khi chạy với tốc độ 50 km/h' },
  ],
  comment: 'Giữ khoảng cách 25 m khi chạy với tốc độ 50 km/h.',
};
const clone = value => structuredClone(value);
const checkpoint = () => ({
  entries: { [question.question_id]: { sourceHash: sourceHash(question), reviewed: true, translation: clone(translation) } },
});

test('accepts complete translations, including numbers in a different word order', () => {
  assert.deepEqual(validateTranslation(question, translation), translation);
});

test('rejects German copied into the Vietnamese question, option, or explanation', () => {
  for (const field of ['question_text', 'comment']) {
    const invalid = clone(translation);
    invalid[field] = question[field];
    assert.throws(() => validateTranslation(question, invalid), /copied/);
  }
  const invalid = clone(translation);
  invalid.options[0].text = question.options[0].text;
  assert.throws(() => validateTranslation(question, invalid), /copied/);
});

test('rejects missing options, reordered letters, changed numbers, and removed brackets', () => {
  const invalidCases = [
    { ...translation, options: translation.options.slice(0, 1) },
    { ...translation, options: [...translation.options].reverse() },
    { ...translation, question_text: translation.question_text.replace('50', '60') },
    { ...translation, options: [{ ...translation.options[0], text: 'Tăng khoảng cách với ô tô màu đỏ' }, translation.options[1]] },
  ];
  invalidCases.forEach(invalid => assert.throws(() => validateTranslation(question, invalid)));
});

test('preserves placeholders and decimal notation', () => {
  const source = { ...question, question_text: 'Abstand {count}: 1,5 m' };
  assert.doesNotThrow(() => validateTranslation(source, { ...translation, question_text: 'Khoảng cách {count}: 1,5 m' }));
  assert.throws(() => validateTranslation(source, { ...translation, question_text: 'Khoảng cách {n}: 1,5 m' }), /placeholders/);
  assert.throws(() => validateTranslation(source, { ...translation, question_text: 'Khoảng cách {count}: 1.5 m' }), /numbers/);
});

test('allows translated formula labels while preserving braces and numbers', () => {
  const source = {
    ...question,
    options: [{ letter: 'A.', text: '{Geschwindigkeit in km/h}/{10} x 3' }],
  };
  const translated = {
    ...translation,
    options: [{ letter: 'A.', text: '{Tốc độ tính bằng km/h}/{10} x 3' }],
  };
  assert.doesNotThrow(() => validateTranslation(source, translated));
  assert.throws(() => validateTranslation(source, {
    ...translated,
    options: [{ letter: 'A.', text: 'Tốc độ tính bằng km/h / 10 x 3' }],
  }), /brackets/);
});

test('removes extra square-bracket markup without changing translation meaning', () => {
  const translated = { ...translation, comment: 'Giữ khoảng cách 25 m khi chạy với tốc độ [50 km/h].' };
  assert.equal(validateTranslation(question, translated).comment, translation.comment);
});

test('numeric questions keep empty options and do not get invented explanations', () => {
  const source = { ...question, options: [], comment: '' };
  const translated = { ...translation, options: [], comment: '' };
  assert.doesNotThrow(() => validateTranslation(source, translated));
  assert.throws(() => validateTranslation(source, { ...translated, comment: 'Nội dung mới' }), /invented/);
});

test('accepts unchanged numeric-only options and official acronyms', () => {
  const options = [{ letter: 'A.', text: '50 km/h' }, { letter: 'B.', text: 'ABS' }];
  assert.doesNotThrow(() => validateTranslation({ ...question, options }, { ...translation, options }));
});

test('resumes only translations matching current source and passing validation', () => {
  assert.deepEqual(cachedTranslation(question, checkpoint()), translation);
  assert.equal(cachedTranslation({ ...question, comment: 'Neue Erklärung' }, checkpoint()), null);
  const invalid = checkpoint();
  invalid.entries[question.question_id].translation.question_text = question.question_text;
  assert.equal(cachedTranslation(question, invalid), null);
  const unreviewed = checkpoint();
  unreviewed.entries[question.question_id].reviewed = false;
  assert.equal(cachedTranslation(question, unreviewed), null);
});

test('keeps reviewed GPT-4.1 translations when continuing with GPT-4o mini', () => {
  const saved = checkpoint();
  saved.model = 'gpt-4.1-2025-04-14';
  saved.entries[question.question_id].sourceHash = sourceHash(question, saved.model);
  assert.deepEqual(cachedTranslation(question, saved), translation);
  assert.equal(cachedTranslation({ ...question, question_text: 'Neue Frage?' }, saved), null);

  saved.entries[question.question_id].model = 'gpt-4o-mini';
  saved.entries[question.question_id].sourceHash = sourceHash(question, 'gpt-4o-mini');
  assert.deepEqual(cachedTranslation(question, saved), translation);
});

test('outputs keep translations separate without mutating source questions or answers', () => {
  const before = clone(question);
  const result = buildOutputs([question], checkpoint());
  assert.deepEqual(result.questions[0], before);
  assert.deepEqual(question, before);
  assert.deepEqual(result.translations[question.question_id], translation);
  assert.deepEqual(audit(result.questions, result.translations), []);
  assert.throws(() => buildOutputs([question], { entries: {} }), /no validated/);
});

test('audit validates independent translations and catches missing entries', () => {
  assert.deepEqual(audit([question], { [question.question_id]: translation }), []);
  assert.match(audit([question], {})[0], /missing/);
});

test('picture-answer text stays empty in both the source and translation', () => {
  const options = [{ letter: 'A.', text: '' }];
  assert.doesNotThrow(() => validateTranslation({ ...question, options }, { ...translation, options }));
  assert.throws(() => validateTranslation(
    { ...question, options },
    { ...translation, options: [{ letter: 'A.', text: 'Biển dừng lại' }] },
  ), /invented/);
});
