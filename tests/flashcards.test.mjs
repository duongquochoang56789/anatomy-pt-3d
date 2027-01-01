import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { buildDeck, stepDeck, findExercise, cardDetails } from "../assets/flashcards.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(resolve(root, "data/tap.json"), "utf8"));
const dl = JSON.parse(readFileSync(resolve(root, "data/dl.json"), "utf8"));

test("buildDeck returns all 144 exercises in stable nhom.so order", () => {
  const deck = buildDeck(data.bai);
  assert.equal(deck.length, 144);
  assert.equal(new Set(deck).size, 144);
  assert.equal(deck[0], "day-nguc-ta-don");
  assert.equal(deck[1], "day-nguc-doc-len");
  assert.equal(deck[2], "hit-dat");
  assert.equal(deck[89], "deadlift-xach-ben");
  assert.equal(deck.indexOf("squat-ta-don"), 90);
  assert.equal(deck.indexOf("squat-ta-truoc"), 91);
  assert.equal(deck[143], "plank-mot-tay");

  const reversed = Object.fromEntries(Object.entries(data.bai).reverse());
  assert.deepEqual(buildDeck(reversed), deck);
  assert.deepEqual(buildDeck(null), []);
});

test("stepDeck wraps across deck boundaries", () => {
  const deck = ["a", "b", "c"];
  assert.equal(stepDeck(deck, 2, 1), 0);
  assert.equal(stepDeck(deck, 0, -1), 2);
  assert.equal(stepDeck(deck, 1, -1), 0);
  assert.equal(stepDeck(deck, 1, 2), 0);
  assert.equal(stepDeck([], 0, 1), -1);

  const fullDeck = buildDeck(data.bai);
  assert.equal(fullDeck[stepDeck(fullDeck, 0, -1)], "plank-mot-tay");
  assert.equal(fullDeck[stepDeck(fullDeck, 143, 1)], "day-nguc-ta-don");
});

test("findExercise keeps a valid current exercise and otherwise starts at the first", () => {
  const deck = buildDeck(data.bai);
  assert.equal(findExercise(deck, "squat-ta-don"), 90);
  assert.equal(findExercise(deck, "not-an-exercise"), 0);
  assert.equal(findExercise(deck, null), 0);
  assert.equal(findExercise([], "squat-ta-don"), -1);
});

test("cardDetails uses structured source text and translates every primary muscle", () => {
  for (const [slug, item] of Object.entries(data.bai)) {
    assert.ok(item.chinh.length > 0, slug);
    for (const key of item.chinh) assert.ok(dl[key]?.v, `${slug}: ${key}`);
  }
  const squat = cardDetails("squat-ta-don", data.bai["squat-ta-don"], dl);
  assert.equal(squat.slug, "squat-ta-don");
  assert.equal(squat.name, "Squat tạ đòn");
  assert.equal(squat.group, "SQUAT");
  assert.equal(squat.muscles[0], "Cơ rộng ngoài (tứ đầu)");
  assert.equal(squat.cue, "Gối đi theo hướng mũi chân");
  assert.equal(squat.mistake, "Gối đổ vào trong khi đứng lên");
});

test("cardDetails renders localized answers, cues and mistakes for the entire deck", () => {
  const deck = buildDeck(data.bai);
  assert.equal(deck.length, 144);
  for (const slug of deck) {
    const item = data.bai[slug];
    const card = cardDetails(slug, item, dl);
    assert.equal(card.slug, slug);
    assert.equal(card.name, item.ten.trim());
    assert.equal(card.group, item.nhom.cd.trim());
    assert.deepEqual(card.muscles, item.chinh.map((key) => dl[key].v.trim()));
    assert.equal(card.cue, item.nhac[0].trim());
    assert.equal(card.mistake, item.loi[0].trim());
    assert.ok(card.muscles.length > 0, slug);
    assert.ok(card.cue.length > 0, slug);
    assert.ok(card.mistake.length > 0, slug);
    assert.doesNotMatch(JSON.stringify(card), /undefined|null|NaN/);
  }
});

test("cardDetails tolerates missing optional fields without undefined text", () => {
  const card = cardDetails("custom", { ten: "Bài thử", nhom: {} }, {});
  assert.equal(card.name, "Bài thử");
  assert.equal(card.group, "");
  assert.deepEqual(card.muscles, []);
  assert.equal(card.cue, "");
  assert.equal(card.mistake, "");
  assert.doesNotMatch(JSON.stringify(card), /undefined|null|NaN/);
});
