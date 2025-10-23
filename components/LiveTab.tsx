import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality } from '@google/genai';
import { decode, createBlob, decodeAudioData } from '../utils/audio';
import Button from './ui/Button';

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

const LiveTab: React.FC = () => {
    const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
    const [transcripts, setTranscripts] = useState<{ user?: string; model?: string }[]>([]);
    const [currentModelTranscript, setCurrentModelTranscript] = useState('');
    const [currentUserTranscript, setCurrentUserTranscript] = useState('');
    const sessionRef = useRef<LiveSession | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    const getAiClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    useEffect(() => {
        return () => { // Cleanup on unmount
            stopConversation();
        }
    },[]);

    const startConversation = async () => {
        setConnectionState('connecting');
        setTranscripts([]);
        setCurrentModelTranscript('');
        setCurrentUserTranscript('');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            nextStartTimeRef.current = 0;

            const ai = getAiClient();
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setConnectionState('connected');
                        if (!audioContextRef.current || !mediaStreamRef.current) return;
                        const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
                        scriptProcessorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createBlob(inputData);
                            sessionPromise.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
                        };
                        source.connect(scriptProcessorRef.current);
                        scriptProcessorRef.current.connect(audioContextRef.current.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        handleServerMessage(message);
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Connection error:', e);
                        setConnectionState('error');
                        stopConversation();
                    },
                    onclose: () => {
                        stopConversation();
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    outputAudioTranscription: {},
                    inputAudioTranscription: {},
                    systemInstruction: `Bạn là trợ lý giọng nói của ABTRIP TRAVEL, hãy trò chuyện một cách tự nhiên, thân thiện và hữu ích.`
                },
            });
            sessionRef.current = await sessionPromise;
        } catch (error) {
            console.error('Failed to start conversation:', error);
            setConnectionState('error');
        }
    };
    
    const handleServerMessage = async (message: LiveServerMessage) => {
        if (message.serverContent?.outputTranscription) {
            setCurrentModelTranscript(prev => prev + message.serverContent!.outputTranscription!.text);
        }
        if (message.serverContent?.inputTranscription) {
            setCurrentUserTranscript(prev => prev + message.serverContent!.inputTranscription!.text);
        }
        if (message.serverContent?.turnComplete) {
            const finalUser = currentUserTranscript + (message.serverContent.inputTranscription?.text || '');
            const finalModel = currentModelTranscript + (message.serverContent.outputTranscription?.text || '');
            if(finalUser || finalModel) {
                 setTranscripts(prev => [...prev, { user: finalUser, model: finalModel }]);
            }
            setCurrentUserTranscript('');
            setCurrentModelTranscript('');
        }

        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
        if (base64Audio && outputAudioContextRef.current) {
            const ctx = outputAudioContextRef.current;
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
            const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.addEventListener('ended', () => audioSourcesRef.current.delete(source));
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += audioBuffer.duration;
            audioSourcesRef.current.add(source);
        }

        if (message.serverContent?.interrupted) {
            for (const source of audioSourcesRef.current.values()) {
                source.stop();
                audioSourcesRef.current.delete(source);
            }
            nextStartTimeRef.current = 0;
        }
    };

    const stopConversation = () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            outputAudioContextRef.current.close();
        }
        setConnectionState('disconnected');
    };

    const isConnectingOrConnected = connectionState === 'connecting' || connectionState === 'connected';

    return (
        <div className="max-w-4xl mx-auto bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="text-center mb-6">
                 <h2 className="text-xl font-bold text-slate-800">Trợ lý Giọng nói Live</h2>
                 <p className="text-slate-500 mt-1">Trò chuyện trực tiếp với AI của ABTRIP TRAVEL.</p>
            </div>

            <div className="flex justify-center mb-6">
                <Button onClick={isConnectingOrConnected ? stopConversation : startConversation} disabled={connectionState === 'connecting'}>
                    {connectionState === 'connecting' && 'Đang kết nối...'}
                    {connectionState === 'connected' && 'Dừng cuộc trò chuyện'}
                    {connectionState === 'disconnected' && 'Bắt đầu cuộc trò chuyện'}
                    {connectionState === 'error' && 'Thử lại'}
                </Button>
            </div>

            <div className="h-96 bg-slate-50 rounded-lg border p-4 overflow-y-auto space-y-4">
                 {transcripts.map((t, i) => (
                    <React.Fragment key={i}>
                        {t.user && <div className="text-right"><span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-lg inline-block">{t.user}</span></div>}
                        {t.model && <div className="text-left"><span className="bg-slate-200 text-slate-800 px-3 py-1 rounded-lg inline-block">{t.model}</span></div>}
                    </React.Fragment>
                ))}
                 {currentUserTranscript && <div className="text-right text-gray-400"><span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg inline-block">{currentUserTranscript}</span></div>}
                 {currentModelTranscript && <div className="text-left text-gray-400"><span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-lg inline-block">{currentModelTranscript}</span></div>}

                 {connectionState === 'disconnected' && !transcripts.length && <p className="text-center text-slate-400">Nhấn nút để bắt đầu...</p>}
                 {connectionState === 'connected' && !transcripts.length && <p className="text-center text-slate-400">Đang lắng nghe...</p>}
                 {connectionState === 'error' && <p className="text-center text-red-500">Đã xảy ra lỗi kết nối. Vui lòng kiểm tra console.</p>}
            </div>
        </div>
    );
};

export default LiveTab;
