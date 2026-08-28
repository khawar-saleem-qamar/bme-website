/** Max UK/US voices shown in the TTS picker. */
export const GOOGLE_TTS_MAX_VOICES = 7;

/**
 * Preferred free synthesis voices (Chrome speechSynthesis).
 * Google voices first, then common UK/US system voices to reach 7.
 */
const PREFERRED_VOICE_ORDER = [
  "Google US English",
  "Google UK English Female",
  "Google UK English Male",
  "Microsoft David - English (United States)",
  "Microsoft Zira - English (United States)",
  "Microsoft Mark - English (United States)",
  "Microsoft Hazel - English (United Kingdom)",
  "Microsoft Susan - English (United Kingdom)",
  "Microsoft George - English (United Kingdom)",
  "Microsoft Aria Online (Natural) - English (United States)",
  "Microsoft Guy Online (Natural) - English (United States)",
  "Microsoft Sonia Online (Natural) - English (United Kingdom)",
  "Microsoft Ryan Online (Natural) - English (United Kingdom)",
];

function isUkUsLang(voice) {
  const lang = String(voice?.lang || "").toLowerCase();
  return lang.startsWith("en-us") || lang.startsWith("en-gb");
}

function isGoogleVoice(voice) {
  return String(voice?.name || "")
    .toLowerCase()
    .includes("google");
}

function isUsLang(voice) {
  return String(voice?.lang || "")
    .toLowerCase()
    .startsWith("en-us");
}

function preferenceRank(voice) {
  const name = String(voice.name || "");
  const preferredIndex = PREFERRED_VOICE_ORDER.findIndex(
    (preferred) => preferred.toLowerCase() === name.toLowerCase()
  );
  if (preferredIndex !== -1) return preferredIndex;

  const isGoogle = isGoogleVoice(voice);
  const langRank = isUsLang(voice) ? 0 : 1;
  return (isGoogle ? 0 : 50) + langRank;
}

function toVoiceOption(voice) {
  return {
    optionId: voice.voiceURI,
    voiceURI: voice.voiceURI,
    name: voice.name,
    displayLabel: voice.name,
    lang: voice.lang,
  };
}

/**
 * Pick up to `limit` voices while keeping a US/UK mix.
 * Google voices are always taken first when present.
 */
function pickBalancedUkUsVoices(voices, limit = GOOGLE_TTS_MAX_VOICES) {
  const sorted = [...voices].sort((a, b) => {
    const rankDiff = preferenceRank(a) - preferenceRank(b);
    if (rankDiff !== 0) return rankDiff;
    return String(a.name).localeCompare(String(b.name));
  });

  const google = sorted.filter(isGoogleVoice);
  const us = sorted.filter((v) => !isGoogleVoice(v) && isUsLang(v));
  const uk = sorted.filter((v) => !isGoogleVoice(v) && !isUsLang(v));

  const picked = [];
  const seen = new Set();

  const take = (voice) => {
    if (!voice || picked.length >= limit) return false;
    if (seen.has(voice.voiceURI)) return false;
    seen.add(voice.voiceURI);
    picked.push(voice);
    return true;
  };

  // Always include available Google UK/US voices first
  google.forEach(take);

  // Fill remaining slots alternating US / UK for a mixed list of 7
  let usIndex = 0;
  let ukIndex = 0;
  let preferUs = true;

  while (picked.length < limit && (usIndex < us.length || ukIndex < uk.length)) {
    if (preferUs && usIndex < us.length) {
      take(us[usIndex++]);
    } else if (!preferUs && ukIndex < uk.length) {
      take(uk[ukIndex++]);
    } else if (usIndex < us.length) {
      take(us[usIndex++]);
    } else if (ukIndex < uk.length) {
      take(uk[ukIndex++]);
    }
    preferUs = !preferUs;
  }

  return picked;
}

/**
 * Returns up to 7 free UK + US speechSynthesis voices.
 * Google free voices first, then other en-US / en-GB voices to fill to 7.
 * @param {SpeechSynthesisVoice[]} [allVoices]
 */
export function getGoogleUkUsVoices(allVoices) {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];

  const source =
    Array.isArray(allVoices) && allVoices.length
      ? allVoices
      : window.speechSynthesis.getVoices();

  const ukUsVoices = source.filter(isUkUsLang);
  return pickBalancedUkUsVoices(ukUsVoices, GOOGLE_TTS_MAX_VOICES).map(
    toVoiceOption
  );
}

/**
 * Resolve a stored voice descriptor back to a live SpeechSynthesisVoice.
 */
export function resolveGoogleVoice(voiceOrUri) {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const uri =
    typeof voiceOrUri === "string"
      ? voiceOrUri
      : voiceOrUri?.voiceURI || voiceOrUri?.optionId;
  if (!uri) return null;
  return (
    window.speechSynthesis.getVoices().find((voice) => voice.voiceURI === uri) ||
    null
  );
}

/**
 * Speak text with a free speechSynthesis voice (Google preferred).
 * Returns the utterance so callers can keep a ref.
 */
export function speakWithGoogleVoice({
  text,
  voice,
  pitch = 1,
  rate = 1,
  onStart,
  onEnd,
  onError,
}) {
  if (!text || typeof window === "undefined" || !window.speechSynthesis) {
    onError?.(new Error("Speech synthesis is not available"));
    return null;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const liveVoice = resolveGoogleVoice(voice);
  if (liveVoice) {
    utterance.voice = liveVoice;
    utterance.lang = liveVoice.lang || "en-US";
  } else {
    utterance.lang = voice?.lang || "en-US";
  }
  utterance.pitch = pitch;
  utterance.rate = rate;

  if (onStart) utterance.onstart = onStart;
  if (onEnd) utterance.onend = onEnd;
  if (onError) utterance.onerror = () => onError(new Error("Speech synthesis error"));

  window.speechSynthesis.speak(utterance);
  return utterance;
}

export function stopGoogleSpeech() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
