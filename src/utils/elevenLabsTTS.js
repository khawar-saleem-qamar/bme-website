const ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1";

export const ELEVENLABS_VOICES = [
  { voiceURI: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", lang: "en-US" },
  { voiceURI: "AZnzlk1XvdvUeBnXmlld", name: "Domi", lang: "en-US" },
  { voiceURI: "EXAVITQu4vr4xnSDxMaL", name: "Bella", lang: "en-US" },
  { voiceURI: "ErXwobaYiN019PkySvjV", name: "Antoni", lang: "en-US" },
  { voiceURI: "MF3mGyEYCl7XYWbV9V6O", name: "Elli", lang: "en-US" },
  { voiceURI: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", lang: "en-US" },
  { voiceURI: "VR6AewLTigWG4xSOukaG", name: "Arnold", lang: "en-US" },
];

const getApiKey = () => import.meta.env.VITE_ELEVENLABS_API_KEY;

export async function synthesizeElevenLabsSpeech({
  text,
  voiceId,
  signal,
  stability = 0.45,
  similarityBoost = 0.75,
  style = 0.25,
  useSpeakerBoost = true,
}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("Missing VITE_ELEVENLABS_API_KEY");
  }

  const response = await fetch(
    `${ELEVENLABS_API_BASE}/text-to-speech/${voiceId}/stream?optimize_streaming_latency=0&output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability,
          similarity_boost: similarityBoost,
          style,
          use_speaker_boost: useSpeakerBoost,
        },
      }),
      signal,
    },
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`ElevenLabs error ${response.status}: ${message}`);
  }

  return response.blob();
}
