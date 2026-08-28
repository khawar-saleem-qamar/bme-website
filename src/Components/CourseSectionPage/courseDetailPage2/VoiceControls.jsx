import React, { useState, useEffect, useRef } from "react";

const VoiceControls = () => {
  const [selectedText, setSelectedText] = useState("");
  const [showSpeakButton, setShowSpeakButton] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [buttonPosition, setButtonPosition] = useState({ x: 0, y: 0 });
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const contentRef = useRef(null);
  const utteranceRef = useRef(null);

  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      if (availableVoices.length > 0) {
        setVoices(availableVoices);
        setSelectedVoice(availableVoices[0] || null);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    const handleTextSelection = () => {
      const selection = window.getSelection();
      const selectedTextString = selection.toString().trim();
      if (selectedTextString && contentRef.current?.contains(selection.anchorNode)) {
        setSelectedText(selectedTextString);
        setShowSpeakButton(true);
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        setButtonPosition({
          x: rect.right + window.scrollX,
          y: rect.bottom + window.scrollY,
        });
      } else {
        setShowSpeakButton(false);
        setShowVoiceMenu(false);
        setSelectedText("");
      }
    };

    document.addEventListener("selectionchange", handleTextSelection);
    return () => document.removeEventListener("selectionchange", handleTextSelection);
  }, []);

  const handleSpeak = (voice = selectedVoice) => {
    if (selectedText && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(selectedText);
      utterance.lang = "en-US";
      utterance.pitch = pitch;
      utterance.rate = rate;
      if (voice) utterance.voice = voice;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        setShowSpeakButton(false);
        window.getSelection().removeAllRanges();
      };
      window.speechSynthesis.speak(utterance);
      utteranceRef.current = utterance;
      setShowVoiceMenu(false);
    }
  };

  const handleVoiceChange = (voiceURI) => {
    const selected = voices.find((voice) => voice.voiceURI === voiceURI);
    setSelectedVoice(selected || null);
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      handleSpeak(selected);
    }
  };

  const handleStopSpeech = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setShowSpeakButton(false);
    window.getSelection().removeAllRanges();
  };

  const toggleVoiceMenu = () => setShowVoiceMenu(!showVoiceMenu);

  const handlePitchChange = (e) => {
    const newPitch = parseFloat(e.target.value);
    setPitch(newPitch);
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      handleSpeak();
    }
  };

  const handleRateChange = (e) => {
    const newRate = parseFloat(e.target.value);
    setRate(newRate);
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      handleSpeak();
    }
  };

  return (
    <>
      {showSpeakButton && (
        <div style={{ position: "absolute", left: `${buttonPosition.x}px`, top: `${buttonPosition.y}px`, zIndex: 1000 }}>
          <button onClick={toggleVoiceMenu} title="Text-to-speech options" className="TextSpechOption">
            •••
          </button>
          {showVoiceMenu && (
            <div className="VoiceDropdown">
              <h4 className="dropdown-title">Select Voice</h4>
              {voices.length > 0 ? (
                voices.map((voice) => (
                  <button
                    key={voice.voiceURI}
                    onClick={() => {
                      handleVoiceChange(voice.voiceURI);
                      handleSpeak(voice);
                    }}
                    className={`voice-option ${selectedVoice?.voiceURI === voice.voiceURI ? "selected" : ""}`}
                  >
                    {voice.name} ({voice.lang})
                  </button>
                ))
              ) : (
                <p className="no-voices">No voices available</p>
              )}
            </div>
          )}
        </div>
      )}
      {isSpeaking && (
        <div className="VoicePlayer">
          <div className="now-playing">
            <p>Now Playing: {selectedVoice?.name || "Default Voice"}</p>
          </div>
          <div className="controls">
            <button onClick={handleStopSpeech} className="stop-button">
              Stop
            </button>
            <select
              onChange={(e) => handleVoiceChange(e.target.value)}
              value={selectedVoice ? selectedVoice.voiceURI : ""}
              className="voice-select"
            >
              <option value="">Select Voice</option>
              {voices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
            <div className="sliders">
              <label className="slider-label">
                Pitch: {pitch.toFixed(1)}
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={pitch}
                  onChange={handlePitchChange}
                  className="slider"
                />
              </label>
              <label className="slider-label">
                Speed: {rate.toFixed(1)}
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={rate}
                  onChange={handleRateChange}
                  className="slider"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default React.memo(VoiceControls);