import { useState, useEffect, useRef, useCallback } from "react";

// Web Speech Synthesis (Text to Speech) Hook
export function useSpeechSynthesis() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      synthRef.current = window.speechSynthesis;
      setIsSupported(true);

      const updateVoices = () => {
        if (synthRef.current) {
          const allVoices = synthRef.current.getVoices();
          setVoices(allVoices);
          
          // Try to select a default gentle English voice
          const defaultVoice = allVoices.find(
            v => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Samantha"))
          ) || allVoices.find(v => v.lang.startsWith("en")) || allVoices[0];
          
          if (defaultVoice) {
            setSelectedVoice(defaultVoice.name);
          }
        }
      };

      updateVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = updateVoices;
      }
    }

    return () => {
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  const stop = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsPlaying(false);
    }
  }, []);

  const speak = useCallback((text: string) => {
    if (!isSupported || !synthRef.current) return;

    // Cancel any current speaking
    synthRef.current.cancel();

    // Clean up text from heavy characters/emojis for smoother speech
    const cleanText = text
      .replace(/[_#*`]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utteranceRef.current = utterance;

    // Apply selected voice
    if (selectedVoice) {
      const voiceObj = voices.find(v => v.name === selectedVoice);
      if (voiceObj) {
        utterance.voice = voiceObj;
      }
    }

    utterance.rate = 1.0; // natural pace
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      setIsPlaying(true);
    };

    utterance.onend = () => {
      setIsPlaying(false);
    };

    utterance.onerror = () => {
      setIsPlaying(false);
    };

    synthRef.current.speak(utterance);
  }, [isSupported, selectedVoice, voices]);

  const pause = useCallback(() => {
    if (synthRef.current && synthRef.current.speaking) {
      synthRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  const resume = useCallback(() => {
    if (synthRef.current && synthRef.current.paused) {
      synthRef.current.resume();
      setIsPlaying(true);
    }
  }, []);

  return {
    speak,
    stop,
    pause,
    resume,
    isPlaying,
    isSupported,
    voices,
    selectedVoice,
    setSelectedVoice
  };
}

// Web Speech Recognition (Speech to Text) Hook
export function useSpeechRecognition(
  onResultCallback?: (result: string) => void,
  onErrorCallback?: (errorMsg: string) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string>("");
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        setIsSupported(true);
        const rec = new SpeechRecognition();
        rec.continuous = false; // Stop when the user stops talking for a natural turn
        rec.interimResults = true;
        rec.lang = "en-US";

        rec.onstart = () => {
          setIsListening(true);
          setError("");
          setTranscript("");
        };

        rec.onresult = (event: any) => {
          let interimTranscript = "";
          let finalTranscript = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }

          const currentTranscript = finalTranscript || interimTranscript;
          setTranscript(currentTranscript);

          if (finalTranscript && onResultCallback) {
            onResultCallback(finalTranscript);
          }
        };

        rec.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          let friendlyError = event.error;
          if (event.error === "network") {
            friendlyError = "Network connection failed. Speech recognition requires an active internet connection to process voice (often blocked in sandboxed origins or iframes).";
          } else if (event.error === "not-allowed") {
            friendlyError = "Microphone access blocked. Please grant microphone permissions in your browser's address bar settings.";
          } else if (event.error === "no-speech") {
            friendlyError = "No speech detected. Speak clearly and close to your microphone, or try typing.";
          } else if (event.error === "aborted") {
            friendlyError = "Listening session was stopped.";
          }
          setError(friendlyError);
          setIsListening(false);
          if (onErrorCallback) {
            onErrorCallback(friendlyError);
          }
        };

        rec.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = rec;
      }
    }
  }, [onResultCallback, onErrorCallback]);

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }

    try {
      recognitionRef.current.start();
    } catch (e) {
      console.warn("Recognition already started or error", e);
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (e) {
      console.error(e);
    }
  }, [isSupported]);

  return {
    isListening,
    transcript,
    error,
    isSupported,
    startListening,
    stopListening
  };
}
