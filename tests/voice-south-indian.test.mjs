import assert from "node:assert/strict";
import test from "node:test";
import { parseLabeledAmount, parseSpokenAmount } from "../lib/voiceForms.ts";
import { basicQuickLog } from "../lib/quickLog.ts";

const TODAY = "2026-12-04";
const log = text => basicQuickLog(text, TODAY, parseSpokenAmount);

test("Tamil amounts: words, joined thousands, lakh with 'and' forms, half and one-and-a-half", () => {
  assert.equal(parseSpokenAmount("ஐம்பதாயிரம்"), 50_000);
  assert.equal(parseSpokenAmount("பத்தாயிரம் ரூபாய்"), 10_000);
  assert.equal(parseSpokenAmount("ஐயாயிரம்"), 5_000);
  assert.equal(parseSpokenAmount("பதினைந்தாயிரம்"), 15_000);
  assert.equal(parseSpokenAmount("இரண்டு லட்சம்"), 200_000);
  assert.equal(parseSpokenAmount("ஒரு லட்சத்து ஐம்பதாயிரம்"), 150_000);
  assert.equal(parseSpokenAmount("ஆயிரத்து ஐநூறு"), 1_500);
  assert.equal(parseSpokenAmount("ஒன்றரை லட்சம்"), 150_000);
  assert.equal(parseSpokenAmount("அரை லட்சம்"), 50_000);
  assert.equal(parseSpokenAmount("2 கோடி"), 20_000_000);
  assert.equal(parseSpokenAmount("50 ஆயிரம்"), 50_000);
  assert.equal(parseSpokenAmount("௫௦௦௦"), 5_000); // Tamil digits
});

test("Telugu amounts: separate and joined thousands, lakhs, crores, one-and-a-half", () => {
  assert.equal(parseSpokenAmount("యాభై వేలు"), 50_000);
  assert.equal(parseSpokenAmount("పదివేలు"), 10_000);
  assert.equal(parseSpokenAmount("ఐదు వందల రూపాయలు"), 500);
  assert.equal(parseSpokenAmount("ఒక లక్ష యాభై వేలు"), 150_000);
  assert.equal(parseSpokenAmount("రెండు కోట్లు"), 20_000_000);
  assert.equal(parseSpokenAmount("ఒకటిన్నర లక్ష"), 150_000);
  assert.equal(parseSpokenAmount("ఇరవై ఐదు వేలు"), 25_000);
  assert.equal(parseSpokenAmount("3 లక్షలు"), 300_000);
  assert.equal(parseSpokenAmount("౨౫౦౦"), 2_500); // Telugu digits
});

test("Kannada amounts: thousands, hundreds, lakhs, one-and-a-half", () => {
  assert.equal(parseSpokenAmount("ಐದು ಸಾವಿರ"), 5_000);
  assert.equal(parseSpokenAmount("ಐದುಸಾವಿರ"), 5_000);
  assert.equal(parseSpokenAmount("ಐನೂರು"), 500);
  assert.equal(parseSpokenAmount("ಎರಡು ಲಕ್ಷ"), 200_000);
  assert.equal(parseSpokenAmount("ಒಂದೂವರೆ ಲಕ್ಷ"), 150_000);
  assert.equal(parseSpokenAmount("ಹತ್ತು ಸಾವಿರ ಐನೂರು"), 10_500);
  assert.equal(parseSpokenAmount("1 ಕೋಟಿ"), 10_000_000);
  assert.equal(parseSpokenAmount("೧೨೦೦"), 1_200); // Kannada digits
});

test("existing English and Hindi amounts still read the same", () => {
  assert.equal(parseSpokenAmount("two lakh fifty thousand"), 250_000);
  assert.equal(parseSpokenAmount("डेढ़ लाख"), 150_000);
  assert.equal(parseSpokenAmount("साढ़े तीन लाख"), 350_000);
  assert.equal(parseSpokenAmount("lakh"), 100_000);
  assert.equal(parseSpokenAmount("1 lakh and 50 thousand"), 150_000);
});

test("labelled fields can be spoken in Tamil, Telugu and Kannada", () => {
  assert.equal(parseLabeledAmount("சம்பளம் ஒரு லட்சம் செலவு ஐம்பதாயிரம்", ["salary"]), 100_000);
  assert.equal(parseLabeledAmount("சம்பளம் ஒரு லட்சம் செலவு ஐம்பதாயிரம்", ["expenses"]), 50_000);
  assert.equal(parseLabeledAmount("జీతం 80 వేలు ఖర్చు 40 వేలు", ["salary"]), 80_000);
  assert.equal(parseLabeledAmount("జీతం 80 వేలు ఖర్చు 40 వేలు", ["expenses"]), 40_000);
  assert.equal(parseLabeledAmount("ಆದಾಯ ಒಂದೂವರೆ ಲಕ್ಷ ಹೂಡಿಕೆ ಇಪ್ಪತ್ತು ಸಾವಿರ", ["income"]), 150_000);
  assert.equal(parseLabeledAmount("ಆದಾಯ ಒಂದೂವರೆ ಲಕ್ಷ ಹೂಡಿಕೆ ಇಪ್ಪತ್ತು ಸಾವಿರ", ["monthly investment"]), 20_000);
});

test("one-line logging without AI understands Tamil, Telugu and Kannada words", () => {
  const ta = log("சம்பளம் 1 லட்சம், வாடகை 25000, பெட்ரோல் 3000");
  assert.equal(ta.checkin.income, 100_000);
  assert.deepEqual(ta.spending.map(s => [s.category, s.amount]), [["housing", 25_000], ["transport", 3_000]]);

  const te = log("జీతం 90 వేలు, అద్దె 20 వేలు, కిరాణా 6000, ఈఎంఐ 15000");
  assert.equal(te.checkin.income, 90_000);
  assert.equal(te.checkin.debt_paid, 15_000);
  assert.deepEqual(te.spending.map(s => [s.category, s.amount]), [["housing", 20_000], ["groceries", 6_000]]);

  const kn = log("ಸಂಬಳ 75 ಸಾವಿರ ಮತ್ತು ಬಾಡಿಗೆ 18000 ಮತ್ತು ಔಷಧ 1200");
  assert.equal(kn.checkin.income, 75_000);
  assert.deepEqual(kn.spending.map(s => [s.category, s.amount]), [["housing", 18_000], ["healthcare", 1_200]]);
});
