// Fixed, explainable rules (not machine learning): type of work + words in saved orders + money position.
type Pair = [string, string];
export type Suggestion = { name: string; url: string; about: Pair; why: Pair };

const STITCHING = /blouse|kurt[ai]|salwar|suit|lehenga|shirt|pant|dress|frock|stitch|silai|alteration|ब्लाउज|कुर्त|सलवार|सूट|लहंग|सिलाई|शर्ट|पैंट|फ्रॉक/i;
const FOOD = /cake|cookie|biscuit|bread|tiffin|lunch|dinner|thali|roti|ladd?oo|achaar|achar|pickle|papad|samosa|namkeen|केक|टिफ़िन|टिफिन|थाली|रोटी|लड्डू|अचार|पापड़|समोसा|नमकीन|खाना/i;

export function schemesFor(profile: any, history: any[], toGet: number, toGive: number): Suggestion[] {
  const names: string[] = history.flatMap((o) => o.lines.map((l: any) => l.name));
  const stitching = names.filter((n) => STITCHING.test(n)).length;
  const food = names.filter((n) => FOOD.test(n)).length;
  const type = profile?.business_type;
  const found: Suggestion[] = [];

  if (type === "tailor" || stitching)
    found.push({ name: "PM Vishwakarma", url: "https://pmvishwakarma.gov.in/",
      about: ["Training, tool support and loans for listed trades. Tailor (darzi) is one of them.", "तय कामों के लिए ट्रेनिंग, औज़ार सहायता और ऋण। दर्ज़ी इनमें शामिल है।"],
      why: type === "tailor" ? ["your profile says you are a tailor.", "आपकी प्रोफ़ाइल में काम दर्ज़ी है।"] : [`${stitching} items in your orders look like stitching work.`, `आपके ऑर्डर की ${stitching} चीज़ें सिलाई के काम जैसी हैं।`] });
  if (type === "baker" || type === "tiffin" || food)
    found.push({ name: "PMFME", url: "https://pmfme.mofpi.gov.in/",
      about: ["Help for micro food processing units: a 35% loan-linked subsidy, up to ₹10 lakh. Check that your food work counts.", "छोटे खाद्य प्रसंस्करण काम के लिए: ऋण से जुड़ी 35% सब्सिडी, ₹10 लाख तक। जाँचें कि आपका काम इसमें आता है।"],
      why: type === "baker" || type === "tiffin" ? ["your profile says you do food work.", "आपकी प्रोफ़ाइल में खाने का काम है।"] : [`${food} items in your orders look like food work.`, `आपके ऑर्डर की ${food} चीज़ें खाने के काम जैसी हैं।`] });
  found.push({ name: "Udyam Registration", url: "https://udyamregistration.gov.in/",
    about: ["Free government registration for a small business.", "छोटे कारोबार का मुफ़्त सरकारी पंजीकरण।"],
    why: history.length ? [`you have ${history.length} saved orders, so you are running a business.`, `आपके ${history.length} ऑर्डर सेव हैं, यानी आपका कारोबार चल रहा है।`] : ["it is useful for any small business.", "यह हर छोटे कारोबार के काम का है।"] });
  if (toGet + toGive > 0)
    found.push({ name: "PM Mudra loan", url: "https://www.mudra.org.in/",
      about: ["Business loans through banks. A loan has to be paid back with interest.", "बैंकों से कारोबार के ऋण। ऋण ब्याज के साथ लौटाना होता है।"],
      why: [`₹${toGet.toLocaleString("en-IN")} is still to come and you have to pay ₹${toGive.toLocaleString("en-IN")}. Look at this only if you need money to keep working.`, `₹${toGet.toLocaleString("en-IN")} आने बाकी हैं और ₹${toGive.toLocaleString("en-IN")} देने हैं। काम चलाने के लिए पैसे चाहिए तभी देखें।`] });
  found.push({ name: "PMEGP", url: "https://www.kviconline.gov.in/pmegpeportal/jsp/pmegponline.jsp",
    about: ["Loan with subsidy for starting a new small unit.", "नया छोटा काम शुरू करने के लिए सब्सिडी वाला ऋण।"],
    why: ["only if you plan to start a new unit.", "केवल तब, जब आप नया काम शुरू करना चाहें।"] });
  return found;
}
