/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, ChangeEvent, useEffect } from "react";
import { 
  ShieldCheck, 
  Upload, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  HelpCircle,
  FileText,
  Image as ImageIcon,
  Mic,
  Camera,
  ArrowRight,
  Info,
  Layers,
  Target,
  Globe,
  Loader2,
  Scan,
  Maximize2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  BookOpen,
  ArrowLeft
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { analyzeContent, getGlobalTrends, TruthVerdict, VerificationResult, GlobalTrend } from "./services/gemini";
import { useSpeechSynthesis, useSpeechRecognition } from "./hooks/useSpeech";

export default function App() {
  const [inputText, setInputText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [file, setFile] = useState<{ data: string; mimeType: string; type: 'image' | 'audio' } | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [history, setHistory] = useState<(VerificationResult & { timestamp: number, id: string, query: string })[]>([]);
  const [trends, setTrends] = useState<GlobalTrend[]>([]);
  const [isLoadingTrends, setIsLoadingTrends] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- HCI Accessibility: Speech & Universal Easy Mode Hooks ---
  const { speak, stop: stopSpeech, isPlaying, isSupported: isTtsSupported } = useSpeechSynthesis();
  
  const [isUniversalMode, setIsUniversalMode] = useState<boolean>(() => {
    return localStorage.getItem("veritas_universal_mode") === "true";
  });

  const handleSpeechInput = (text: string) => {
    setInputText(text);
  };

  const handleSpeechError = (errorMsg: string) => {
    if (isUniversalMode) {
      if (errorMsg.toLowerCase().includes("network")) {
        speak("Voice dictation network connection lost. Please try typing or pasting your rumor manually instead.");
      } else if (errorMsg.toLowerCase().includes("access") || errorMsg.toLowerCase().includes("allowed") || errorMsg.toLowerCase().includes("permission")) {
        speak("Microphone access is blocked. Please grant microphone permissions in your browser's address bar settings.");
      } else if (errorMsg.toLowerCase().includes("no speech")) {
        speak("I couldn't hear you clearly. Please speak closer to your microphone, or try typing.");
      }
    }
  };

  const { isListening, startListening, stopListening, isSupported: isSttSupported, error: micError } = useSpeechRecognition(handleSpeechInput, handleSpeechError);

  const toggleUniversalMode = () => {
    const nextMode = !isUniversalMode;
    setIsUniversalMode(nextMode);
    localStorage.setItem("veritas_universal_mode", String(nextMode));
    stopSpeech();
    
    if (nextMode) {
      setTimeout(() => {
        speak("Universal audio mode is active. Tap the large round green microphone button in the middle and read or say what you hear.");
      }, 300);
    } else {
      speak("Standard interface active.");
    }
  };

  const speakCurrentResult = () => {
    if (!result) return;
    const isTrue = result.verdict === TruthVerdict.TRUE;
    const isFalse = result.verdict === TruthVerdict.FALSE;
    const isMisleading = result.verdict === TruthVerdict.MISLEADING;
    
    let audioVerdict = "not yet confirmed";
    if (isTrue) audioVerdict = "rated as SAFE and FACTUALLY TRUE";
    if (isFalse) audioVerdict = "rated as FALSE and FABRICATED";
    if (isMisleading) audioVerdict = "rated as TRICKY and MISLEADING";
    
    const explanationText = result.explanation || result.summary;
    speak(`The result of this check is: ${audioVerdict}. With a credibility rating of ${result.credibilityScore} percent out of 100. Short summary: ${result.summary}. Full reason: ${explanationText}.`);
  };

  const playTutorial = () => {
    speak("Welcome to Veritas truth intelligence. We make checking any rumor easy with auditory support. Step 1: Tap the big round microphone in the middle, speak any claim you heard, then release. Or tap the Lens button to snap a photo of some printed paper or news. Step 2: Press the verify button. Step 3: Listen as Veritas reads the results aloud automatically. Tap anywhere to silence the audio guide.");
  };

  const speakDailyTrends = () => {
    if (trends.length === 0) {
      speak("Connected to systems. Download in progress. Try again in three seconds.");
      return;
    }
    const header = `Today, we are tracking ${trends.length} active claims globally. Here are the top three. `;
    const items = trends.slice(0, 3).map((item, idx) => {
      const simplifiedVerdict = item.verdict === TruthVerdict.TRUE ? "factual and checked true" : item.verdict === TruthVerdict.FALSE ? "untrue and fabricated news" : "misleading, use caution";
      return `Story ${idx + 1} from ${item.location}: "${item.claim}". This rumor is analyzed as ${simplifiedVerdict}. `;
    }).join(" ");
    speak(header + items + "Tap global monitoring to check more details on screen.");
  };

  useEffect(() => {
    const saved = localStorage.getItem('veritas_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  useEffect(() => {
    const fetchTrends = async () => {
      setIsLoadingTrends(true);
      const data = await getGlobalTrends();
      setTrends(data);
      setIsLoadingTrends(false);
    };
    fetchTrends();
  }, []);

  const saveToHistory = (newResult: VerificationResult, query: string) => {
    const entry = {
      ...newResult,
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      query: query || (file ? `Media Scan: ${file.type}` : "System Query")
    };
    const newHistory = [entry, ...history].slice(0, 50); // Keep last 50
    setHistory(newHistory);
    localStorage.setItem('veritas_history', JSON.stringify(newHistory));
  };

  const startCamera = async () => {
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera error:", err);
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const [activeTab, setActiveTab] = useState<'scan' | 'feed' | 'atlas'>('scan');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const stats = {
    total: 44201 + history.length,
    falseRate: 32 + (history.filter(h => h.verdict === TruthVerdict.FALSE).length > 0 ? -1 : 0)
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        const base64 = canvasRef.current.toDataURL('image/jpeg').split(',')[1];
        setFile({ data: base64, mimeType: 'image/jpeg', type: 'image' });
        stopCamera();
      }
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = (event.target?.result as string).split(",")[1];
      const type = selectedFile.type.startsWith('image/') ? 'image' : 'audio';
      setFile({ data: base64, mimeType: selectedFile.type, type });
    };
    reader.readAsDataURL(selectedFile);
  };

  const clearAll = () => {
    setInputText("");
    setFile(null);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAnalyze = async () => {
    if (!inputText && !file) return;
    
    setIsAnalyzing(true);
    setResult(null);
    
    const analysisResult = await analyzeContent({
      text: inputText,
      image: file?.type === 'image' ? file.data : undefined,
      audio: file?.type === 'audio' ? file.data : undefined,
      mimeType: file?.mimeType,
    });
    
    if (analysisResult) {
      setResult(analysisResult);
      saveToHistory(analysisResult, inputText);
      
      if (isUniversalMode) {
        const audioVerdict = analysisResult.verdict === TruthVerdict.TRUE ? "rated as SAFE and FACTUALLY TRUE" : analysisResult.verdict === TruthVerdict.FALSE ? "rated as FALSE and FABRICATED" : "rated as MISLEADING or TRICKY";
        const spokenExplanation = `Check completed. The result is ${audioVerdict}. With credibility score of ${analysisResult.credibilityScore} percent out of 100. Simple summary: ${analysisResult.summary}. Reason: ${analysisResult.explanation}`;
        setTimeout(() => {
          speak(spokenExplanation);
        }, 100);
      }
    }
    setIsAnalyzing(false);
  };

  const getVerdictConfig = (verdict: TruthVerdict) => {
    switch (verdict) {
      case TruthVerdict.TRUE:
        return { icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/5", border: "border-emerald-500/20", shadow: "shadow-emerald-500/10" };
      case TruthVerdict.FALSE:
        return { icon: XCircle, color: "text-rose-500", bg: "bg-rose-500/5", border: "border-rose-500/20", shadow: "shadow-rose-500/10" };
      case TruthVerdict.MISLEADING:
        return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/5", border: "border-amber-500/20", shadow: "shadow-amber-500/10" };
      default:
        return { icon: HelpCircle, color: "text-slate-500", bg: "bg-white/5", border: "border-white/10", shadow: "shadow-white/5" };
    }
  };

  return (
    <div className="min-h-screen bg-brand-black text-brand-gray font-sans selection:bg-brand-accent selection:text-black relative overflow-x-hidden">
      {/* Tactical Background Elements */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,#00f2ff10,transparent)] opacity-40"></div>
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(rgba(0,242,255,0.03) 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-brand-accent/20 to-transparent"></div>
      </div>

      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-brand-black/80 backdrop-blur-md border-b border-white/10 px-6 py-4 flex justify-between items-center transition-all">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 md:w-10 md:h-10 bg-white flex items-center justify-center rounded-sm">
            <div className="w-5 h-5 md:w-6 md:h-6 border-2 border-black rotate-45"></div>
          </div>
          <div className="group cursor-pointer">
            <h1 className="text-sm md:text-xl font-bold tracking-widest uppercase text-white group-hover:animate-pulse transition-all">Veritas <span className="font-thin text-white/50 underline underline-offset-4 decoration-1 hidden sm:inline">Intelligence</span></h1>
            <p className="text-[8px] md:text-[10px] text-white/40 tracking-[0.2em] uppercase font-medium">CORE_OS v2.4.0</p>
          </div>
        </div>
        <div className="flex items-center gap-4 md:gap-8">
          <nav className="hidden lg:flex gap-8 text-[11px] font-semibold tracking-wider text-white/60 uppercase items-center">
            <button 
              onClick={() => setActiveTab('scan')}
              className={`transition-all pb-1 border-b ${activeTab === 'scan' ? 'text-brand-accent border-brand-accent' : 'hover:text-white border-transparent'}`}
            >
              Dashboard
            </button>
            <button 
              onClick={() => setActiveTab('feed')}
              className={`transition-all pb-1 border-b ${activeTab === 'feed' ? 'text-brand-accent border-brand-accent' : 'hover:text-white border-transparent'}`}
            >
              Global Monitoring
            </button>
            <button 
              onClick={() => setActiveTab('atlas')}
              className={`transition-all pb-1 border-b ${activeTab === 'atlas' ? 'text-brand-accent border-brand-accent' : 'hover:text-white border-transparent'}`}
            >
              Bias Atlas
            </button>
          </nav>
          <div className="h-4 w-[1px] bg-white/20 hidden lg:block"></div>
          
          {/* Universal Accessibility Mode Toggle */}
          <button 
            onClick={toggleUniversalMode}
            className={`flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full border transition-all text-[10px] md:text-[11px] font-black uppercase tracking-wider active:scale-95 ${
              isUniversalMode 
                ? 'bg-emerald-500/30 border-emerald-500 text-emerald-300 font-extrabold shadow-[0_0_15px_rgba(16,185,129,0.4)] animate-pulse' 
                : 'bg-white/5 border-white/10 hover:bg-white/30 text-white/70 hover:text-white'
            }`}
          >
            <Volume2 className={`w-4 h-4 ${isUniversalMode ? 'animate-bounce text-emerald-400' : 'text-white/40'}`} />
            <span>{isUniversalMode ? "Audio Speak Mode [ON]" : "Easy Audio Assist"}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-[10px] md:text-[11px] uppercase tracking-wider text-white/40">
            <div className="w-2 h-2 rounded-full bg-brand-accent animate-pulse"></div>
            <span>Operational</span>
          </div>
          <button 
            onClick={() => setIsAuthenticated(!isAuthenticated)}
            className={`${isAuthenticated ? 'bg-brand-accent text-brand-black' : 'bg-white text-black'} px-3 md:px-5 py-2 rounded-sm text-[10px] md:text-[11px] font-black uppercase tracking-tighter hover:opacity-90 transition-all active:scale-95 leading-none`}
          >
            {isAuthenticated ? 'Admin_01' : 'Login'}
          </button>
        </div>
      </header>

      <main className="pt-32 pb-24 px-6 max-w-6xl mx-auto min-h-[70vh]">
        {activeTab === 'scan' ? (
          isUniversalMode ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-10"
            >
              {/* Universal Easy Mode Hero Panel */}
              <div className="bg-gradient-to-br from-emerald-950/20 via-zinc-900 to-black border-2 border-emerald-500/30 rounded-3xl p-8 md:p-12 text-center relative overflow-hidden shadow-2xl">
                <div className="absolute top-4 right-4 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <span className="text-[10px] md:text-sm text-emerald-300 font-black uppercase bg-emerald-950/80 px-4 py-1.5 rounded-full border border-emerald-500/30">Easy Audio Mode Active</span>
                </div>
                
                <h1 className="text-3xl md:text-6xl font-black tracking-tight text-white mb-3 font-serif leading-none mt-2">
                  Speak & Listen Check
                </h1>
                <p className="text-white/60 text-sm md:text-lg max-w-xl mx-auto font-medium leading-relaxed">
                  We check rumors and speak the truth aloud. No complex words or typing required.
                </p>

                {/* Quick Interactive Audio Helpers */}
                <div className="mt-8 flex flex-wrap gap-4 justify-center">
                  <button 
                    onClick={playTutorial}
                    className="flex items-center gap-2.5 bg-emerald-500 text-black px-6 py-3.5 rounded-full text-xs font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md shadow-emerald-500/20"
                  >
                    <BookOpen className="w-4 h-4 text-black" />
                    <span>🔊 Speak Quick Tutorial</span>
                  </button>
                  <button 
                    onClick={speakDailyTrends}
                    className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 px-6 py-3.5 rounded-full text-xs font-black text-white hover:text-white transition-all hover:scale-105"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>🔊 Listen to Daily News Summary ({trends.length})</span>
                  </button>
                </div>
              </div>

              {/* Central Voice Check & Camera Check Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-8 bg-zinc-950 rounded-3xl p-6 md:p-10 border-2 border-white/10 flex flex-col justify-between relative shadow-xl">
                  <div>
                    <span className="text-xs font-black tracking-widest uppercase text-emerald-400 block mb-4">Step 1: Spoken / Text Input</span>
                    
                    {/* Microphone Area */}
                    <div className="flex flex-col items-center justify-center py-12 border border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
                      <button 
                        onClick={isListening ? stopListening : startListening}
                        className={`w-36 h-36 md:w-44 md:h-44 rounded-full flex flex-col items-center justify-center transition-all cursor-pointer ${
                          isListening 
                            ? 'bg-rose-505 text-white bg-rose-500 shadow-[0_0_60px_rgba(239,68,68,0.7)] animate-pulse scale-105 border-4 border-white' 
                            : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-[0_0_40px_rgba(16,185,129,0.5)] hover:scale-105 active:scale-95'
                        }`}
                      >
                        {isListening ? (
                          <>
                            <div className="flex gap-1.5 mb-2 items-end h-8">
                              <span className="w-2 bg-white rounded-full animate-[pulse_0.8s_infinite] h-5"></span>
                              <span className="w-2 bg-white rounded-full animate-[pulse_0.8s_infinite_0.15s] h-8"></span>
                              <span className="w-2 bg-white rounded-full animate-[pulse_0.8s_infinite_0.3s] h-6"></span>
                              <span className="w-2 bg-white rounded-full animate-[pulse_0.8s_infinite_0.45s] h-4"></span>
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-white">TAP TO STOP</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-12 h-12 mb-2 text-black" />
                            <span className="text-xs font-black uppercase tracking-widest text-black">TAP & SPEAK</span>
                          </>
                        )}
                      </button>
                      
                      <p className="text-white/60 text-sm text-center mt-6 max-w-sm font-medium leading-relaxed px-4">
                        {isListening ? "Listening... Speak now and tap again when done!" : "Tap the green microphone and speak the rumor you heard."}
                      </p>

                      {micError && (
                        <div className="mt-4 mx-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs text-center max-w-md animate-pulse">
                          <p className="font-extrabold uppercase tracking-widest mb-1 text-[10px] text-rose-400">⚠️ Dictation Assist Issue</p>
                          <p className="text-white/80 font-medium leading-relaxed">{micError}</p>
                          <p className="text-white/40 mt-2 text-[9px] uppercase tracking-wider font-bold">You can still type your query directly in the box below!</p>
                        </div>
                      )}
                    </div>

                    {/* Transcript output or manual attachment */}
                    <div className="mt-8 bg-black/60 p-6 rounded-2xl border border-white/10 space-y-4">
                      {inputText ? (
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block mb-2">Transcribed spoken statement:</span>
                          <p className="text-lg md:text-xl text-white font-medium italic leading-relaxed">"{inputText}"</p>
                          <button 
                            onClick={() => setInputText("")} 
                            className="mt-3 text-xs uppercase font-black text-rose-400 hover:text-rose-300 transition-colors flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Clear Text and Re-Speak</span>
                          </button>
                        </div>
                      ) : (
                        <p className="text-white/30 text-xs italic text-center py-4">No content transcribed yet. Tap and speak or write something above.</p>
                      )}

                      {file && (
                        <div className="flex items-center justify-between bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/30">
                          <div className="flex items-center gap-3">
                            {file.type === 'image' ? <ImageIcon className="w-4 h-4 text-emerald-400" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                            <span className="text-xs font-extrabold uppercase text-emerald-400">Attached Media_{file.type.toUpperCase()}</span>
                          </div>
                          <button onClick={() => setFile(null)} className="hover:text-rose-400 transition-colors">
                            <XCircle className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Attachment Shortcuts */}
                  <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-3 p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors text-xs font-black uppercase tracking-widest text-white/80"
                    >
                      <Upload className="w-5 h-5 text-emerald-400" />
                      <span>📁 Select Image File</span>
                    </button>
                    <button 
                      onClick={isCameraActive ? stopCamera : startCamera}
                      className={`flex items-center justify-center gap-3 p-4 rounded-2xl border text-xs font-black uppercase tracking-widest transition-all ${
                        isCameraActive 
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' 
                          : 'border-white/10 bg-white/5 hover:bg-white/10 text-white/80'
                      }`}
                    >
                      <Camera className="w-5 h-5 text-emerald-400" />
                      <span>📷 Use Lens Photo</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col justify-between gap-6">
                  {/* Step 2 triggers */}
                  <div className="bg-zinc-950 rounded-3xl p-8 border-2 border-white/10 flex-grow flex flex-col justify-between shadow-xl">
                    <div>
                      <span className="text-xs font-black tracking-widest uppercase text-white/40 block mb-3">Step 2: Start Scan</span>
                      <h2 className="text-2xl font-serif text-white italic">Veritas Core Analysis</h2>
                      <p className="text-xs text-white/50 leading-relaxed mt-2 font-medium">
                        Veritas will check factual databases, evaluate regional context, and generate a clear voice narration explaining if it is real or fake.
                      </p>
                    </div>

                    <div className="mt-8">
                      <button 
                        onClick={handleAnalyze}
                        disabled={isAnalyzing || (!inputText && !file)}
                        className="w-full h-20 bg-emerald-500 disabled:bg-white/5 disabled:text-white/20 text-black font-black uppercase text-xs tracking-widest rounded-2xl hover:bg-emerald-400 transition-all active:scale-95 shadow-[0_0_30px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin text-black" />
                            <span>CHECKING TRUTH...</span>
                          </>
                        ) : (
                          <>
                            <span>🔊 TAP TO CHECK NOW</span>
                            <ArrowRight className="w-5 h-5 text-black" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Audio Controls Console */}
                  <div className="bg-zinc-950 p-6 rounded-3xl border-2 border-white/10 shadow-lg">
                    <span className="text-[10px] font-black text-white/40 uppercase tracking-widest block mb-3">🔊 Audio Voice Engine</span>
                    <div className="flex gap-2.5 items-center bg-white/5 p-3 rounded-xl border border-white/5">
                      <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white">Browser Synthesis Standby</span>
                    </div>
                    {isPlaying && (
                      <button 
                        onClick={stopSpeech}
                        className="w-full mt-4 p-3 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-black uppercase tracking-widest transition-colors"
                      >
                        ⏹️ Silence Voice Guidance
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Camera Area inside Easy Mode Container */}
              {isCameraActive && (
                <div className="bg-black/95 rounded-3xl border-2 border-emerald-500 overflow-hidden relative p-6 flex flex-col items-center shadow-2xl">
                  <span className="text-sm text-emerald-400 font-extrabold mb-4 uppercase tracking-widest">Camera Lens view - snaps paper text</span>
                  <div className="relative w-full max-w-2xl aspect-video rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-inner">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                  <div className="mt-6 flex gap-4">
                    <button onClick={stopCamera} className="px-8 py-3 bg-white/10 border border-white/10 text-white rounded-xl text-xs font-black uppercase tracking-widest">Cancel</button>
                    <button onClick={capturePhoto} className="px-8 py-3 bg-emerald-500 text-black rounded-xl text-xs font-black uppercase tracking-widest">📸 Snap Camera</button>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <>
              {/* Hero Section */}
              <div className="text-center mb-16 px-4">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[10px] font-bold text-brand-accent/40 uppercase tracking-[0.3em] mb-4"
                >
                  Tactical Information Analysis
                </motion.div>
                <motion.h1 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-4xl md:text-7xl font-light tracking-tight mb-6 text-white font-serif leading-tight"
                >
                  Intelligence for <span className="italic font-normal text-brand-accent">Absolute Truth.</span>
                </motion.h1>
                <motion.p 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="text-white/40 text-sm md:text-base max-w-2xl mx-auto font-medium tracking-wide"
                >
                  Verify narratives across any media layer with our peer-reviewed core logic.
                </motion.p>
              </div>

              {/* Content Area Wrap */}
              <div className="relative z-10 lg:grid lg:grid-cols-12 lg:gap-8 items-start">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="lg:col-span-8 bg-white/5 rounded-lg p-1 shadow-2xl border border-white/10 relative group"
                >
                  <div className="absolute -inset-1 bg-brand-accent/5 rounded-lg blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                  <div className="relative flex flex-col bg-brand-black/40 rounded-lg">
                    <div className="relative group/input">
                      <textarea
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder="Paste claim, text fragment, or URL here for instant validation..."
                        className="relative w-full min-h-[160px] md:min-h-[220px] p-8 text-lg font-light bg-transparent border border-white/10 rounded-t-lg outline-none resize-none placeholder:text-white/10 focus:border-brand-accent/30 transition-colors"
                      />
                      
                      {file && (
                        <div className="absolute bottom-6 left-8 flex items-center gap-3 bg-brand-accent/10 backdrop-blur-sm rounded-md px-4 py-2 border border-brand-accent/20">
                          {file.type === 'image' ? <ImageIcon className="w-4 h-4 text-brand-accent" /> : <Mic className="w-4 h-4 text-brand-accent" />}
                          <span className="text-[10px] font-mono text-brand-accent hover:text-white transition-colors cursor-default">ATTACHED_{file.type.toUpperCase()}</span>
                          <button onClick={() => setFile(null)} className="hover:text-rose-500 transition-colors">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between p-4 bg-white/[0.02] border-t border-white/10 rounded-b-lg">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center gap-2 px-4 py-3 rounded border border-white/10 hover:bg-white/5 transition-colors group"
                        >
                          <Upload className="w-4 h-4 text-white/40 group-hover:text-brand-accent transition-colors" />
                          <span className="text-[10px] font-bold uppercase tracking-widest">Upload</span>
                        </button>
                        <button 
                          onClick={isCameraActive ? stopCamera : startCamera}
                          className={`flex items-center gap-2 px-4 py-3 rounded border transition-colors group ${isCameraActive ? 'border-brand-accent/50 bg-brand-accent/10' : 'border-white/10 hover:bg-white/5'}`}
                        >
                          <Camera className={`w-4 h-4 ${isCameraActive ? 'text-brand-accent animate-pulse' : 'text-white/40 group-hover:text-white'}`} />
                          <span className="text-[10px] font-bold uppercase tracking-widest">{isCameraActive ? 'Active' : 'Lens'}</span>
                        </button>
                      </div>
                      
                      <button 
                        onClick={handleAnalyze}
                        disabled={isAnalyzing || (!inputText && !file)}
                        className="bg-brand-accent text-brand-black px-8 py-3 font-black uppercase text-[11px] tracking-tighter hover:brightness-110 disabled:bg-white/10 disabled:text-white/20 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center gap-2 shadow-[0_0_20px_-5px_rgba(0,242,255,0.4)]"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-black" />
                            <span>Processing...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify Content</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Camera Interface Overlay */}
                  <AnimatePresence>
                    {isCameraActive && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="absolute inset-x-0 bottom-0 top-[220px] bg-black z-20 rounded-b-lg overflow-hidden flex flex-col"
                      >
                        <div className="absolute inset-0 z-10 pointer-events-none border border-brand-accent/20">
                          <div className="absolute top-4 left-4 w-4 h-4 border-t-2 border-l-2 border-brand-accent/30"></div>
                          <div className="absolute top-4 right-4 w-4 h-4 border-t-2 border-r-2 border-brand-accent/30"></div>
                          <div className="absolute bottom-4 left-4 w-4 h-4 border-b-2 border-l-2 border-brand-accent/30"></div>
                          <div className="absolute bottom-4 right-4 w-4 h-4 border-b-2 border-r-2 border-brand-accent/30"></div>
                        </div>
                        <video 
                          ref={videoRef} 
                          autoPlay 
                          playsInline 
                          className="w-full h-full object-cover opacity-60"
                        />
                        <canvas ref={canvasRef} className="hidden" />
                        <div className="absolute bottom-6 inset-x-0 flex justify-center gap-4 z-20">
                          <button 
                            onClick={stopCamera}
                            className="px-6 py-2 bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm border border-white/10"
                          >
                            Abort
                          </button>
                          <button 
                            onClick={capturePhoto}
                            className="w-14 h-14 bg-brand-accent rounded-full flex items-center justify-center border-4 border-white/20 shadow-xl shadow-brand-accent/50 active:scale-95 transition-transform"
                          >
                            <Scan className="w-6 h-6 text-black" />
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>

                <aside className="hidden lg:block lg:col-span-4 space-y-6">
                  <div className="bg-white/5 border border-white/10 p-6 rounded-lg relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-brand-accent/5 blur-2xl group-hover:bg-brand-accent/10 transition-colors"></div>
                    <h2 className="text-xs font-bold uppercase tracking-widest text-brand-accent/60 mb-4 flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-brand-accent animate-ping"></div>
                      Your Intelligence Log
                    </h2>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                      {history.length > 0 ? (
                        history.slice(0, 5).map((item) => (
                          <button 
                            key={item.id}
                            onClick={() => setResult(item)}
                            className={`w-full flex items-start gap-4 p-3 bg-white/5 rounded border-l-2 transition-all hover:bg-white/10 text-left ${getVerdictConfig(item.verdict).border.replace('border-', 'border-l-')}`}
                          >
                            <div className="text-[9px] text-white/30 font-mono py-1 shrink-0">
                              {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            <div className="flex-grow min-w-0">
                              <p className="text-[11px] font-medium text-white/70 line-clamp-1 italic mb-1">{item.query}</p>
                              <span className={`text-[9px] uppercase tracking-tighter font-black ${getVerdictConfig(item.verdict).color}`}>
                                {item.verdict}
                              </span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="py-8 text-center border border-dashed border-white/10 rounded">
                          <p className="text-[10px] text-white/20 uppercase tracking-widest leading-relaxed">No active logs detected.<br/>Initiate scan for data.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-2">
                     <div className="text-[9px] font-mono text-white/20 uppercase tracking-widest flex justify-between">
                      <span>SES_ID: {history.length > 0 ? history[0].id.toUpperCase() : 'NO_SESSION'}</span>
                      <span>LOG_COUNT: {history.length}</span>
                     </div>
                  </div>
                </aside>
              </div>
            </>
          )
        ) : activeTab === 'feed' ? (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <div className="flex justify-between items-end border-b border-white/10 pb-6">
              <div>
                <h2 className="text-3xl font-serif text-white tracking-tight italic">Intelligence Stream</h2>
                <p className="text-white/40 text-xs font-bold uppercase tracking-widest mt-2">Real-time global narrative monitoring</p>
              </div>
              <div className="flex gap-4">
                <div className="px-3 py-1 bg-brand-accent/10 border border-brand-accent/20 rounded text-[9px] font-black uppercase text-brand-accent">Total Scan: {stats.total.toLocaleString()}</div>
                <div className="px-3 py-1 bg-rose-500/10 border border-rose-500/20 rounded text-[9px] font-black uppercase text-rose-500">False: {stats.falseRate}%</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoadingTrends && trends.length === 0 && (
                <div className="col-span-full py-20 flex flex-col items-center justify-center border border-white/5 bg-white/5 rounded-xl">
                  <Loader2 className="w-8 h-8 animate-spin text-brand-accent mb-4" />
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Synchronizing Global Nodes...</p>
                </div>
              )}
              
              {trends.map((item, idx) => (
                <div 
                  key={`trend-${idx}`}
                  className="bg-white/5 border border-white/10 rounded-lg p-6 hover:border-brand-accent/30 transition-all group relative overflow-hidden"
                >
                  <div className="flex justify-between mb-4">
                    <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">{item.source}_INTEL</span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded ${getVerdictConfig(item.verdict).bg} ${getVerdictConfig(item.verdict).color} border ${getVerdictConfig(item.verdict).border}`}>
                      {item.verdict}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-3 tracking-tight italic line-clamp-3 leading-relaxed">
                    "{item.claim}"
                  </h3>
                  <div className="h-[1px] w-full bg-white/10 my-4"></div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                       <div className={`w-2 h-2 rounded-full ${getVerdictConfig(item.verdict).color} shadow-[0_0_8px_currentColor]`}></div>
                       <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">
                         {item.location}
                       </span>
                    </div>
                    <span className="text-[9px] font-mono text-white/20">
                      {item.timestamp}
                    </span>
                  </div>
                </div>
              ))}

              {history.length > 0 && (
                <div className="col-span-full pt-8 flex items-center gap-4">
                  <div className="h-[1px] flex-grow bg-white/10"></div>
                  <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.4em]">Archived Intelligence</span>
                  <div className="h-[1px] flex-grow bg-white/10"></div>
                </div>
              )}

              {history.map((item) => (
                <button 
                  key={item.id} 
                  onClick={() => {
                    setResult(item);
                    setActiveTab('scan');
                  }}
                  className="bg-white/5 border border-white/10 rounded-lg p-6 hover:border-brand-accent/30 transition-all group text-left relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3 text-brand-accent" />
                  </div>
                  <div className="flex justify-between mb-4">
                    <span className="text-[10px] font-mono text-white/30">ID_REF: #{item.id.toUpperCase()}</span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded ${getVerdictConfig(item.verdict).bg} ${getVerdictConfig(item.verdict).color} border ${getVerdictConfig(item.verdict).border}`}>
                      {item.verdict}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-3 tracking-tight italic line-clamp-2 leading-relaxed">
                    "{item.summary}"
                  </h3>
                  <div className="h-[1px] w-full bg-white/10 my-4"></div>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                       <div className={`w-2 h-2 rounded-full ${getVerdictConfig(item.verdict).color} shadow-[0_0_8px_currentColor]`}></div>
                       <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">
                         Score: {item.credibilityScore}%
                       </span>
                    </div>
                    <span className="text-[9px] font-mono text-white/20">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))}

              {trends.length === 0 && history.length === 0 && !isLoadingTrends && (
                <div className="col-span-full py-32 flex flex-col items-center justify-center border border-dashed border-white/10 rounded-xl">
                  <Layers className="w-12 h-12 text-white/5 mb-6" />
                  <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/20">Archive currently empty</p>
                  <button 
                    onClick={() => setActiveTab('scan')}
                    className="mt-6 text-[10px] text-brand-accent border-b border-brand-accent/20 hover:border-brand-accent transition-colors pb-1 uppercase font-bold"
                  >
                    Start your first verification
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-10"
          >
            <div className="w-full max-w-4xl bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-accent/50 to-transparent"></div>
              
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
                <div>
                  <h2 className="text-3xl font-serif text-white italic tracking-tighter">Global Bias Atlas</h2>
                  <p className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-bold mt-1">Real-time narrative distortion mapping</p>
                </div>
                <div className="flex gap-2">
                  {['North America', 'Europe', 'Asia', 'Global'].map(region => (
                    <button key={region} className="px-3 py-1.5 rounded bg-white/5 border border-white/10 text-[9px] font-bold uppercase tracking-widest text-white/40 hover:text-white hover:bg-white/10 transition-all">
                      {region}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[400px]">
                <div className="lg:col-span-8 bg-black/40 rounded-xl border border-white/5 relative flex items-center justify-center p-4">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,242,255,0.05),transparent)] animate-pulse"></div>
                  {/* Mock World Map with Points */}
                  <div className="relative w-full h-full opacity-40">
                    <Globe className="w-full h-full text-brand-accent/20 stroke-[0.5]" />
                    {trends.slice(0, 5).map((trend, i) => (
                      <div 
                        key={`pin-${i}`}
                        className={`absolute w-2 h-2 rounded-full animate-ping ${getVerdictConfig(trend.verdict).color.replace('text-', 'bg-')}`}
                        style={{ 
                          top: `${20 + (i * 15) % 60}%`, 
                          left: `${15 + (i * 20) % 70}%` 
                        }}
                      ></div>
                    ))}
                  </div>
                  <div className="absolute bottom-6 right-6 flex flex-col gap-2">
                     {trends.length > 0 && (
                       <div className="flex flex-col gap-1 bg-black/80 p-3 rounded border border-white/10 backdrop-blur-md">
                          <div className="text-[8px] font-black uppercase text-white/30 tracking-widest mb-1 leading-none">Global Event Tracking</div>
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${getVerdictConfig(trends[0].verdict).color.replace('text-', 'bg-')}`}></div>
                            <span className="text-[9px] font-mono text-white/80 line-clamp-1">{trends[0].claim}</span>
                          </div>
                       </div>
                     )}
                  </div>
                </div>
                
                <div className="lg:col-span-4 space-y-4">
                   <div className="p-4 bg-white/5 rounded border border-white/10">
                      <div className="text-[10px] font-black text-brand-accent uppercase mb-2">Live Bias Distribution</div>
                      <div className="space-y-4 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
                        {trends.length > 0 ? trends.map((trend, i) => (
                          <div key={i} className="flex flex-col gap-1 pb-3 border-b border-white/5 last:border-0 last:pb-0">
                            <div className="flex justify-between items-center">
                              <span className="text-[9px] font-mono text-white/40 uppercase">{trend.location}</span>
                              <span className={`text-[8px] font-black uppercase ${getVerdictConfig(trend.verdict).color}`}>{trend.verdict}</span>
                            </div>
                            <p className="text-[10px] text-white/60 leading-tight italic line-clamp-2">"{trend.claim}"</p>
                          </div>
                        )) : (
                          <div className="py-10 text-center opacity-20">
                            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                            <span className="text-[9px] font-bold uppercase tracking-widest">Aggregating Signal...</span>
                          </div>
                        )}
                      </div>
                   </div>
                   <div className="p-4 bg-brand-accent/5 rounded border border-brand-accent/20">
                      <p className="text-[10px] text-brand-accent leading-relaxed italic">
                        {trends.length > 0 
                          ? `"High concentration of ${trends.filter(t => t.verdict === TruthVerdict.FALSE).length} fabricated reports identifies a cluster in ${trends[0].location}. Strategic monitoring recommended."`
                          : "Noticeable uptick in automated misinformation clusters originating from decentralized nodes. Integrity core adjusting sensitivity."
                        }
                      </p>
                   </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Results Sections */}
        <AnimatePresence>
          {result && !isAnalyzing && (
            <motion.div 
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-12 space-y-8"
            >
              {/* Verdict Header */}
              <div className="bg-brand-surface border border-white/10 rounded-lg overflow-hidden flex flex-col shadow-2xl relative">
                <motion.div 
                  animate={{ y: [0, 600, 0] }}
                  transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-x-0 h-[1px] bg-white/5 z-0 pointer-events-none"
                />
                <div className="p-8 flex flex-col md:flex-row justify-between items-start gap-8 border-b border-white/10 relative z-10">

                  <div className="max-w-xl">
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                      <div className={`text-[10px] font-black uppercase tracking-[0.3em] ${getVerdictConfig(result.verdict).color} flex items-center gap-2`}>
                        <div className={`w-2 h-2 rounded-full ${getVerdictConfig(result.verdict).color === 'text-emerald-500' ? 'bg-emerald-500' : getVerdictConfig(result.verdict).color === 'text-rose-500' ? 'bg-rose-500' : 'bg-amber-500'} animate-pulse`} />
                        Critical Analysis Complete
                      </div>
                      
                      {isTtsSupported && (
                        <button 
                          onClick={isPlaying ? stopSpeech : speakCurrentResult}
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 ${
                            isPlaying 
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' 
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                          }`}
                        >
                          <Volume2 className={`w-3.5 h-3.5 ${isPlaying ? 'animate-bounce' : ''}`} />
                          <span>{isPlaying ? '⏹ STOP VOICE' : '🔊 HEAR AUDIT REPORT'}</span>
                        </button>
                      )}
                    </div>
                    <h2 className="text-4xl md:text-5xl font-serif font-light mb-6 text-white leading-tight">
                      {result.verdict}: <span className="text-white/60 font-serif italic text-3xl md:text-4xl block mt-2">"{result.summary}"</span>
                    </h2>
                    <p className="text-sm text-white/50 leading-relaxed max-w-lg italic">
                      {result.explanation}
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-4 min-w-[160px]">
                    <div className="w-32 h-32 relative">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="2" />
                        <motion.circle 
                          cx="50" 
                          cy="50" 
                          r="45" 
                          fill="none" 
                          stroke={result.credibilityScore > 70 ? '#10b981' : result.credibilityScore > 40 ? '#f59e0b' : '#f43f5e'} 
                          strokeWidth="3" 
                          strokeDasharray="282.7" 
                          initial={{ strokeDashoffset: 282.7 }}
                          animate={{ strokeDashoffset: 282.7 - (282.7 * result.credibilityScore) / 100 }}
                          strokeLinecap="round"
                          transition={{ duration: 1.5, ease: "easeOut" }}
                        />
                      </svg>
                      <motion.div 
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute inset-0 flex flex-col items-center justify-center"
                      >
                        <span className="text-3xl font-black font-mono text-white">{result.credibilityScore}</span>
                        <span className="text-[8px] uppercase tracking-widest text-white/40">Integrity</span>
                      </motion.div>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest ${
                      result.credibilityScore > 70 ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-500' : 
                      result.credibilityScore > 40 ? 'bg-amber-500/10 border-amber-500/40 text-amber-500' : 
                      'bg-rose-500/10 border-rose-500/40 text-rose-500'
                    }`}>
                      {result.credibilityScore > 70 ? 'High Trust' : result.credibilityScore > 40 ? 'Partial Data' : 'High Risk'}
                    </div>
                  </div>
                </div>

                {/* Analysis Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border-b border-white/10 bg-gradient-to-b from-brand-surface to-black/50">
                  <div className="p-8 border-b md:border-b-0 md:border-r border-white/10 relative">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-white/1 rounded-bl-full pointer-events-none"></div>
                    <div className="flex items-center gap-2 mb-6">

                      <Target className="w-4 h-4 text-white/20" />
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">Intent & Bias</span>
                    </div>
                    
                    <div className="space-y-6">
                      <div className="text-center pb-4 border-b border-white/5">
                        <div className="text-xl font-bold tracking-tight text-white mb-1">
                          {result.biasIndicator.label}
                        </div>
                        <p className="text-[10px] text-white/40 italic">
                          Narrative Bias detected at {Math.abs(result.biasIndicator.score)}% shift.
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div className="text-[10px] font-bold text-white/30 uppercase tracking-tight">Intent Breakdown</div>
                        <p className="text-[11px] text-white/60 leading-relaxed italic">
                          "{result.intentAnalysis}"
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-8 border-b md:border-b-0 md:border-r border-white/10">
                    <div className="flex items-center gap-2 mb-6">
                      <Layers className="w-4 h-4 text-white/20" />
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">The Context Gap</span>
                    </div>
                    
                    <div className="space-y-6">
                      <div>
                        <div className="text-[10px] text-amber-500 font-bold uppercase tracking-widest mb-2">Internal Conflict</div>
                        <p className="text-xs text-white/60 leading-relaxed italic">{result.contextEngine.missingInfo}</p>
                      </div>
                      <div>
                        <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-2">Narrative History</div>
                        <p className="text-xs text-white/60 leading-relaxed italic">{result.contextEngine.background}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-8">
                    <div className="flex items-center gap-2 mb-6">
                      <Globe className="w-4 h-4 text-white/20" />
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest block">Regional Signal</span>
                    </div>
                    
                    <div className="flex items-center gap-4 p-4 bg-white/5 rounded border border-white/10">
                      <div className="w-10 h-10 rounded bg-white/10 flex items-center justify-center font-bold text-[11px] uppercase text-white/80">LCL</div>
                      <div className="text-[11px] text-white/60 leading-snug">
                        Analysis synchronized with <br/> <span className="text-white font-bold tracking-tight">{result.regionalContext}</span>
                      </div>
                    </div>
                    
                    <div className="mt-8 space-y-4">
                      <div className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest mb-2">Societal Impact</div>
                      <p className="text-xs text-white/60 leading-relaxed italic">{result.contextEngine.impact}</p>
                    </div>
                  </div>
                </div>

                {/* Bottom Interactive Bar */}
                <div className="p-4 bg-white/[0.02] flex flex-col md:flex-row justify-between items-center gap-4">
                  <div className="flex gap-4">
                    <button className="flex items-center gap-2 px-6 py-2.5 bg-white/5 border border-white/10 rounded text-[10px] font-bold uppercase tracking-widest hover:bg-white/10 transition-colors">
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                      Share Intelligence
                    </button>
                    <button 
                      onClick={clearAll}
                      className="flex items-center gap-2 px-6 py-2.5 bg-white/5 border border-white/10 rounded text-[10px] font-bold uppercase tracking-widest hover:bg-white/10 transition-colors"
                    >
                      New Scan
                    </button>
                  </div>
                  <div className="text-[10px] italic text-white/30 font-mono">
                    VERITAS_CORE_ENGINE :: CONFIDENCE_INTERVAL_94.2% :: {new Date().toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer info */}
        {!result && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-12"
          >
            <div className="space-y-4 group">
              <div className="w-12 h-12 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center group-hover:border-white/30 transition-all">
                <ShieldCheck className="w-6 h-6 text-white/40 group-hover:text-white transition-all" />
              </div>
              <h4 className="font-bold text-[11px] uppercase tracking-widest text-white/60">Fact Verification</h4>
              <p className="text-xs text-white/30 leading-relaxed font-medium">Cross-referenced against global databases and peer-reviewed sources in real-time.</p>
            </div>
            <div className="space-y-4 group">
              <div className="w-12 h-12 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center group-hover:border-white/30 transition-all">
                <Layers className="w-6 h-6 text-white/40 group-hover:text-white transition-all" />
              </div>
              <h4 className="font-bold text-[11px] uppercase tracking-widest text-white/60">Intent Analysis</h4>
              <p className="text-xs text-white/30 leading-relaxed font-medium">AI analyzes semantic markers to detect manipulation and emotional engineering.</p>
            </div>
            <div className="space-y-4 group">
              <div className="w-12 h-12 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center group-hover:border-white/30 transition-all">
                <Globe className="w-6 h-6 text-white/40 group-hover:text-white transition-all" />
              </div>
              <h4 className="font-bold text-[11px] uppercase tracking-widest text-white/60">Bias Atlas</h4>
              <p className="text-xs text-white/30 leading-relaxed font-medium">Understands local nuances and regional linguistic shifts to isolate truth from noise.</p>
            </div>
          </motion.div>
        )}
      </main>
      
      {/* Footer Label */}
      <footer className="py-24 border-t border-white/10 px-6 text-center mb-20 lg:mb-0">
        <div className="flex flex-col items-center gap-6">
          <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-white flex items-center justify-center rounded-sm">
              <div className="w-5 h-5 border-[1.5px] border-black rotate-45"></div>
            </div>
            <span className="font-bold tracking-widest text-sm text-white">VERITAS INTELLIGENCE</span>
          </div>
          <div className="flex gap-8 text-[9px] uppercase tracking-[0.3em] font-semibold text-white/20">
            <span>Privacy Protocol</span>
            <span>Security Log</span>
            <span>API Access</span>
          </div>
          <p className="text-[10px] font-bold text-white/10 uppercase tracking-[0.2em] max-w-sm mx-auto">Providing a sovereign digital intelligence layer for an informed global collective.</p>
        </div>
      </footer>

      {/* Mobile Sticky Navigation */}
      <div className="lg:hidden fixed bottom-6 inset-x-6 z-50">
        <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-2 flex justify-around items-center shadow-2xl">
          <button 
            onClick={() => setActiveTab('scan')}
            className={`flex flex-col items-center gap-1 p-3 rounded-xl transition-all ${activeTab === 'scan' ? 'bg-brand-accent text-black scale-105' : 'text-white/40'}`}
          >
            <Scan className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase tracking-tighter">Scan</span>
          </button>
          <button 
            onClick={() => setActiveTab('feed')}
            className={`flex flex-col items-center gap-1 p-3 rounded-xl transition-all ${activeTab === 'feed' ? 'bg-brand-accent text-black scale-105' : 'text-white/40'}`}
          >
            <Layers className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase tracking-tighter">Feed</span>
          </button>
          <button 
            onClick={() => setActiveTab('atlas')}
            className={`flex flex-col items-center gap-1 p-3 rounded-xl transition-all ${activeTab === 'atlas' ? 'bg-brand-accent text-black scale-105' : 'text-white/40'}`}
          >
            <Globe className="w-5 h-5" />
            <span className="text-[9px] font-bold uppercase tracking-tighter">Atlas</span>
          </button>
        </div>
      </div>
    </div>
  );
}
