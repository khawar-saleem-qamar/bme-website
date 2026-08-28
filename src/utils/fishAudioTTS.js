const PROD_TTS_URL =
  import.meta.env.VITE_FISH_AUDIO_TTS_URL ||
  "https://us-central1-biomedica-609f0.cloudfunctions.net/fishAudioTtsHttp";

const PROD_VOICES_URL =
  import.meta.env.VITE_FISH_AUDIO_VOICES_URL ||
  "https://us-central1-biomedica-609f0.cloudfunctions.net/fishAudioVoicesHttp";

function getTtsUrl() {
  return import.meta.env.DEV ? "/api/fish-audio/v1/tts" : PROD_TTS_URL;
}

function getVoicesUrl(params) {
  return import.meta.env.DEV
    ? `/api/fish-audio/model?${params}`
    : `${PROD_VOICES_URL}?${params}`;
}

export const FISH_AUDIO_FALLBACK_VOICES = [
  {
    optionId: "default",
    voiceURI: "",
    name: "Fish Audio Default",
    displayLabel: "Fish Audio Default",
    lang: "en-US",
  },
];

export async function fetchFishAudioVoices({ signal, pageSize = 24 } = {}) {
  const params = new URLSearchParams({
    page_size: String(pageSize),
    page_number: "1",
    language: "en",
    sort_by: "task_count",
  });

  const response = await fetch(getVoicesUrl(params), { signal });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Fish Audio voices error ${response.status}: ${message}`);
  }

  const data = await response.json();
  const items = Array.isArray(data?.items) ? data.items : [];

  return items
    .filter((item) => item?.type === "tts" && item?.state === "trained")
    .map((item) => ({
      optionId: item._id,
      voiceURI: item._id,
      name: item.title || "Fish Audio Voice",
      displayLabel: item.title || "Fish Audio Voice",
      lang: item.languages?.[0] || "en-US",
    }));
}

export async function synthesizeFishAudioSpeech({
  text,
  referenceId,
  signal,
  speed = 1,
  volume = 0,
  temperature = 0.7,
  format = "mp3",
}) {
  const body = {
    text,
    format,
    normalize: true,
    chunk_length: 300,
    latency: "normal",
    temperature,
    top_p: 0.7,
    prosody: {
      speed: Math.min(2, Math.max(0.5, speed)),
      volume,
      normalize_loudness: true,
    },
  };

  if (referenceId) {
    body.reference_id = referenceId;
  }

  const response = await fetch(getTtsUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Fish Audio TTS error ${response.status}: ${message}`);
  }

  return response.blob();
}
