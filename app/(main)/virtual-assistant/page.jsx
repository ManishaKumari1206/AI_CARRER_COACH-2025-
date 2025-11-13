"use client"; 
import './style.css';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Bot, User, Mic, Loader2, ArrowLeft } from 'lucide-react';
const initialSystemInstruction = "You are a friendly, expert Career Coach AI. Your goal is to guide the user in their professional development, answer questions about careers, interviews, and strategies. Keep your responses encouraging and concise, especially since you are speaking them aloud.";

/**
 * Main component for the Gemini Voice Assistant using Web Speech API for I/O.
 */
export default function App() {
    const [chatHistory, setChatHistory] = useState([]);
    const [isListening, setIsListening] = useState(false);
    const [listeningTranscript, setListeningTranscript] = useState('');
    const [isThinking, setIsThinking] = useState(false);
    const [statusMessage, setStatusMessage] = useState("Ready. Tap the microphone to speak."); // Ensure initial state is a string
    const chatLogRef = useRef(null);
    const recognitionRef = useRef(null);

    // This state will hold the API key if it's detected/provided by the global environment.
    const [apiKey] = useState(
        typeof window !== 'undefined' && typeof window.__initial_auth_token !== 'undefined' 
            ? "" // If running in Canvas, we pass an empty string and rely on the platform proxy
            : "AIzaSyB1aq0LRTbXaSazkO40CtDFOGiKZimP8Aw" // Placeholder if not in the platform
    );

    // --- Speech-to-Text (STT) Setup ---

    useEffect(() => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            setStatusMessage("Browser Error: Voice Input (STT) is not supported.");
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;

        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            setIsListening(true);
            setListeningTranscript("Listening...");
            setStatusMessage("");
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setListeningTranscript(transcript);
            handleUserMessage(transcript);
        };

        recognition.onerror = (event) => {
            console.error('Speech Recognition Error:', event.error);
            setListeningTranscript("");
            setIsListening(false);
            if (event.error !== 'no-speech') {
                setStatusMessage(`Voice Input Error: ${event.error}. Tap the mic to try again.`);
            } else {
                 setStatusMessage("No speech detected. Tap the mic to try again.");
            }
        };

        recognition.onend = () => {
             // Only set listening to false if AI isn't immediately taking over
            if (!isThinking) {
                 setIsListening(false);
                 setListeningTranscript("");
                 // Revert to initial status message if recognition didn't trigger a conversation
                 if (chatHistory.length === 0 && !isThinking) {
                    setStatusMessage("Ready. Tap the microphone to speak.");
                 }
            }
        };

        // Cleanup on component unmount
        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        };
    }, [isThinking, chatHistory.length]);


    // --- Text-to-Speech (TTS) Output - Browser Native ---

    const speakResponse = useCallback((text) => {
        if (!('speechSynthesis' in window)) {
            setStatusMessage("TTS failed: Browser Speech Synthesis is unavailable.");
            return;
        }

        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 1.0;
        utterance.rate = 1.0;
        
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => v.lang.startsWith('en-') && (v.name.includes('Google') || v.name.includes('Microsoft') || v.default));
        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        utterance.onerror = (event) => {
             console.error('TTS Error:', event);
             setStatusMessage("Warning: TTS failed to speak the response.");
        };

        window.speechSynthesis.speak(utterance);
    }, []);


    // --- Gemini API Call ---

    const callGeminiApi = useCallback(async (userPrompt) => {
        if (isThinking) return;
        
        setIsThinking(true);
        setStatusMessage("AI is thinking...");

        // Exponential backoff retry logic
        const maxRetries = 3;
        const initialDelay = 1000; // 1 second

        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                let keyParam = "";
                if (apiKey) {
                    keyParam = `?key=${apiKey}`;
                }
                
                // Using the specific model for the request
                const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent${keyParam}`;
                
                const currentHistory = [...chatHistory, { role: "user", parts: [{ text: userPrompt }] }];

                const payload = {
                    contents: currentHistory,
                    systemInstruction: {
                        parts: [{ text: initialSystemInstruction }]
                    },
                };

                const response = await fetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.status === 429 && attempt < maxRetries - 1) {
                    // Rate limit hit, apply exponential backoff
                    const delay = initialDelay * Math.pow(2, attempt);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue; // Retry the loop
                }
                
                if (response.status === 403) {
                     throw new Error("API Key Error (403 Forbidden). Check if your key is valid or if usage limits have been hit.");
                }
                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error?.message || `API call failed with status ${response.status}`);
                }

                const result = await response.json();
                const aiResponseText = result.candidates?.[0]?.content?.parts?.[0]?.text || "I apologize, I received an empty response. Please try asking again.";
                
                // Update history and speak
                const newHistory = [...currentHistory, { role: "model", parts: [{ text: aiResponseText }] }];
                setChatHistory(newHistory);
                
                speakResponse(aiResponseText);
                setStatusMessage("Response spoken aloud. Tap the mic to speak back.");
                return; // Success, exit function

            } catch (error) {
                if (attempt === maxRetries - 1) {
                    console.error("Gemini API Error after all retries:", error);
                    setStatusMessage(`Server Error: Failed to get AI response. Details: ${error.message.substring(0, 150)}...`);
                }
            } finally {
                setIsThinking(false);
            }
        }
    }, [chatHistory, isThinking, speakResponse, apiKey]);


    // --- User Message Handling ---

    const handleUserMessage = useCallback((transcript) => {
        if (!transcript.trim()) {
            setStatusMessage("I didn't catch that. Please try again.");
            return;
        }

        // Stop current listening cycle if it's still running
        if (isListening && recognitionRef.current) {
             recognitionRef.current.stop();
        }

        // Add the user's recognized speech to the history
        const userMessage = transcript.trim();
        setChatHistory(prev => [...prev, { role: "user", parts: [{ text: userMessage }] }]);
        
        // Call the AI
        callGeminiApi(userMessage);

    }, [callGeminiApi, isListening]);


    // --- UI/Control Logic ---

    const toggleListening = () => {
        if (isThinking) {
            setStatusMessage("AI is busy thinking. Please wait for the response to finish.");
            return;
        }
        
        // If the speech is currently playing, interrupt it first
        if (window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
        }

        if (isListening) {
            // User manually stopped listening
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
            // recognitionRef.current.stop() calls recognition.onend, which updates state
        } else {
            // Start listening
            setListeningTranscript("");
            if (recognitionRef.current) {
                recognitionRef.current.start();
            } else {
                setStatusMessage("Initialization error: Speech recognition not ready.");
            }
        }
    };

    // Scroll to bottom whenever chat history updates
    useEffect(() => {
        if (chatLogRef.current) {
            chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
        }
    }, [chatHistory]);
    
    // --- Render Functions ---

    const ChatBubble = ({ message }) => {
        const isUser = message.role === 'user';
        return (
            <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`p-4 rounded-xl max-w-xs md:max-w-md shadow-lg break-words transition-all duration-300 ${
                    isUser 
                    ? 'bg-cyan-600 text-white rounded-br-none' // User bubble: Vibrant Cyan
                    : 'bg-white text-gray-900 rounded-tl-none' // AI bubble: Pure White background, Black text
                }`}>
                    <div className="flex items-center space-x-2 mb-1">
                        {isUser 
                            ? <User className="w-4 h-4 text-white" /> 
                            : <Bot className="w-4 h-4 text-cyan-600" /> // Use a dark cyan on white for AI icon
                        }
                        <span className={`font-semibold text-sm ${isUser ? 'text-white' : 'text-gray-700'}`}>{isUser ? 'You' : 'CareerCoach AI'}</span>
                    </div>
                    <p className="text-base mt-1">{message.parts[0].text}</p>
                </div>
            </div>
        );
    };


    return (
        // Overall Background: Soft Charcoal Gray (bg-gray-800)
        <div className="flex flex-col items-center min-h-screen bg-gray-800 text-white p-4 pt-4 md:pt-8">
            
            {/* Back Link */}
            <div className="w-full max-w-xl mb-4">
                <a 
                    href="/" // Assuming the root path "/" is the main AI Career Coach dashboard
                    className="inline-flex items-center text-xl font-semibold text-gray-300 hover:text-white underline transition-colors -ml-1" 
                >
                    <ArrowLeft className="w-6 h-6 mr-2" /> 
                    Back to AI Career Coach
                </a>
            </div>

            {/* Main Card: Lighter Charcoal (bg-gray-700) */}
            <div className="w-full max-w-xl bg-gray-700 shadow-2xl rounded-xl p-6 md:p-8 border border-gray-800">
                
                {/* Heading Color: text-gray-950 (Near Black) */}
                <h1 className="text-4xl font-extrabold text-center text-gray-950 mb-1 mt-4 tracking-tight">
                    AI CARRER COACH 
                </h1>
                
                {/* Subheading Color: text-gray-950 (Near Black) */}
               <p className="text-center text-xl font-extrabold text-gray-950 mb-6">
                    (Voice Mode)
                </p>

                {/* Chat Log: Deeper Charcoal (bg-gray-900) */}
                <div ref={chatLogRef} id="chat-log" className="h-96 overflow-y-auto border border-gray-600 rounded-xl p-4 mb-6 space-y-4 bg-gray-900 shadow-inner">
                    <ChatBubble message={{ role: 'model', parts: [{ text: "Hello! I am your AI Carrer Coach. I'm ready for your questions. Just tap the microphone and speak." }] }} />
                    {chatHistory.map((message, index) => (
                        <ChatBubble key={index} message={message} />
                    ))}
                    {isThinking && (
                            <div className="flex justify-start">
                                <div className="p-3 rounded-xl rounded-tl-none max-w-xs shadow-md bg-white text-gray-900">
                                    <Loader2 className="w-5 h-5 animate-spin inline-block mr-2 text-cyan-500" /> 
                                    <span className="text-sm">AI is drafting a response...</span>
                                </div>
                            </div>
                    )}
                </div>

                {/* Status and Microphone Button */}
                <div className="flex flex-col items-center">
                    <div className="w-full text-center mb-4 min-h-[30px] flex items-center justify-center">
                        {isListening ? (
                            // Transcript display when actively listening
                            <div className="p-2 rounded-lg bg-cyan-700 text-white font-semibold shadow-md">
                                <p className="font-bold">{listeningTranscript || "Listening..."}</p>
                            </div>
                        ) : (
                            // Status message display (idle, error, thinking)
                            <div className={`p-2 rounded-lg ${
                                statusMessage.includes("Error") 
                                ? 'bg-red-800 text-white' 
                                : statusMessage.includes("Warning") 
                                    ? 'bg-yellow-700 text-white' 
                                    : 'text-gray-950 bg-gray-300' // Idle status message background
                            }`}>
                                <p className="text-sm">{statusMessage}</p>
                            </div>
                        )}
                    </div>

                    {/* Microphone Button: Cyan default, Red when active */}
                    <button 
                        onClick={toggleListening}
                        disabled={isThinking} // Only disable if AI is mid-response
                        className={`
                            w-20 h-20 rounded-full shadow-xl transition-all duration-300 transform 
                            flex items-center justify-center 
                            focus:outline-none focus:ring-4 
                            ${
                                isListening
                                ? 'bg-red-600 hover:bg-red-700 ring-red-500 ring-opacity-50 scale-110' // Red for clear active state
                                : 'bg-cyan-600 hover:bg-cyan-700 ring-cyan-500 ring-opacity-50' // Cyan default button
                            }
                            ${isThinking ? 'opacity-50 cursor-not-allowed' : ''}
                        `}
                    >
                        <Mic className={`w-10 h-10 ${isListening ? 'text-white fill-current' : 'text-white'}`} />
                    </button>
                </div>
            </div>
        </div>
    );
}
