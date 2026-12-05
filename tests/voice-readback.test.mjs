import assert from "node:assert/strict";
import test from "node:test";
import { spokenAmount, readBackText, confirmIntent } from "../lib/voiceReadback.ts";

test("amounts are said the Indian way", () => {
  assert.equal(spokenAmount(120000), "1.2 lakh");
  assert.equal(spokenAmount(25000), "25 thousand");
  assert.equal(spokenAmount(1800), "1,800 rupees");
  assert.equal(spokenAmount(32000000), "3.2 crore");
  assert.equal(spokenAmount(12345), "12,345 rupees");
  assert.equal(spokenAmount(3500, "AED"), "3,500 dirhams");
});

test("read-back sentence lists what will be saved and asks to confirm", () => {
  const t = readBackText([
    { kind: "checkin", label: "Reached your bank", amount: 120000 },
    { kind: "spend", label: "Swiggy", amount: 1800, detail: "Dining out" },
    { kind: "holding", label: "PPF", amount: 320000 },
  ]);
  assert.equal(t, "I heard: reached your bank 1.2 lakh, Swiggy 1,800 rupees in dining out and PPF balance 3.2 lakh. Shall I save these? Say yes or no.");
  assert.match(readBackText([{ kind: "spend", label: "Petrol", amount: 2000 }]), /Shall I save it\?/);
  const many = readBackText(Array.from({ length: 8 }, (_, i) => ({ kind: "spend", label: `Item ${i}`, amount: 100 })));
  assert.match(many, /and 3 more\. Shall I save these/);
  assert.match(readBackText([]), /couldn’t find anything/);
});

test("yes / no in English and Indian languages; 'no' wins when both appear", () => {
  for (const y of ["yes", "Yes please save", "okay", "haan", "हाँ", "ठीक है", "சரி", "ஆமா", "అవును", "సరే", "ಹೌದು", "ಸರಿ", "theek hai"]) assert.equal(confirmIntent(y), "yes", y);
  for (const n of ["no", "cancel", "not correct", "nahi", "नहीं", "இல்லை", "వద్దు", "ಬೇಡ", "no that's wrong"]) assert.equal(confirmIntent(n), "no", n);
  assert.equal(confirmIntent("blue elephant"), null);
  assert.equal(confirmIntent(""), null);
});
