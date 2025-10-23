
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage } from '../types';
import { generateChatResponse, generateSpeech } from '../services/geminiService';
import Button from './ui/Button';
import Toggle from './ui/Toggle';
import { decode, decodeAudioData } from '../utils/audio';
import ImagePreviewModal from './ui/ImagePreviewModal';

interface HomeTabProps {
  onSuggestImage: (prompt: string) => void;
}

const HomeTab: React.FC<HomeTabProps> = ({ onSuggestImage }) => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [userInput, setUserInput] = useState('');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [useProMode, setUseProMode] = useState(false);
    const [playingAudio, setPlayingAudio] = useState<number | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const audioContextRef = useRef<AudioContext | null>(null);

    const scrollToBottom = () => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); };
    useEffect(scrollToBottom, [messages]);
    
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        }
    }, [userInput]);

    useEffect(() => {
        setMessages([{ role: 'model', text: 'Xin chào! Tôi là Trợ lý Marketing AI của ABTRIP TRAVEL. Tôi có thể giúp gì cho chiến dịch sắp tới của bạn?', suggestions: ["Lên kế hoạch nội dung cho tour Hà Giang tháng 7", "Tạo 3 slogan cho ABTRIP TRAVEL", "Phân tích đối thủ cạnh tranh"] }]);
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }, []);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setSelectedImage(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handlePlayAudio = async (text: string, index: number) => {
        if (!audioContextRef.current) return;
        setPlayingAudio(index);
        try {
            const base64Audio = await generateSpeech(text);
            if (base64Audio) {
                const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current, 24000, 1);
                const source = audioContextRef.current.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioContextRef.current.destination);
                source.start();
                source.onended = () => setPlayingAudio(null);
            } else {
                setPlayingAudio(null);
            }
        } catch (error) {
            console.error("Error playing audio:", error);
            setPlayingAudio(null);
        }
    };

    const sendAndProcessMessage = async (messageHistory: ChatMessage[]) => {
        setIsLoading(true);
        setError('');
        try {
            const { text: responseText, sources, suggestions } = await generateChatResponse(messageHistory, useProMode);
            setMessages(prev => [...prev, { role: 'model', text: responseText, groundingSources: sources, suggestions }]);
        } catch (err) {
            setError('Rất tiếc, đã có lỗi xảy ra. Vui lòng thử lại.');
            console.error(err);
            // Revert optimistic update on error
            setMessages(messageHistory.slice(0, -1));
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedInput = userInput.trim();
        if ((!trimmedInput && !selectedImage) || isLoading) return;
        
        const newUserMessage: ChatMessage = { role: 'user', text: trimmedInput, image: selectedImage };
        const newMessages: ChatMessage[] = [...messages, newUserMessage];
        setMessages(newMessages);
        setUserInput('');
        setSelectedImage(null);
        if(fileInputRef.current) fileInputRef.current.value = '';
        
        await sendAndProcessMessage(newMessages);
    };

    const handleSuggestionClick = async (suggestion: string) => {
        if (isLoading) return;
        const newUserMessage: ChatMessage = { role: 'user', text: suggestion };
        const newMessages: ChatMessage[] = [...messages, newUserMessage];
        setMessages(newMessages);
        await sendAndProcessMessage(newMessages);
    };
    
    const ChatMessageRenderer: React.FC<{ text: string }> = ({ text }) => {
        const parts = text.split(/(\[IMAGE_PROMPT:".*?"\])/g).filter(Boolean);

        return (
            <div className="prose prose-sm max-w-none prose-p:my-2 prose-headings:my-3">
                {parts.map((part, index) => {
                    const match = part.match(/\[IMAGE_PROMPT:"(.*?)"\]/);
                    if (match) {
                        const prompt = match[1];
                        return (
                             <div key={index} className="my-3 text-center not-prose">
                                <Button onClick={() => onSuggestImage(prompt)} variant="secondary" className="!bg-indigo-100 !text-indigo-700 hover:!bg-indigo-200 !font-medium !px-3 !py-1.5 !text-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" /></svg>
                                    Tạo hình ảnh minh họa
                                </Button>
                            </div>
                        );
                    }
                    return <ReactMarkdown key={index} remarkPlugins={[remarkGfm]}>{part}</ReactMarkdown>;
                })}
            </div>
        );
    };

    const GroundingSource: React.FC<{ source: any, index: number }> = ({ source, index }) => {
        const uri = source.web?.uri || source.maps?.uri || '#';
        const title = source.web?.title || source.maps?.title || `Nguồn ${index + 1}`;
        const isMap = !!source.maps;
        return (
            <a href={uri} target="_blank" rel="noopener noreferrer" className="inline-block text-xs bg-gray-200 text-gray-700 rounded-full px-3 py-1 hover:bg-gray-300 transition-colors">
                {isMap ? '📍' : '🌐'} {title}
            </a>
        );
    }

    return (
        <>
            <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />
            <div className="flex flex-col h-[calc(100vh-200px)] max-w-4xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200">
                <div className="flex-1 p-6 overflow-y-auto">
                    <div className="space-y-6">
                        {messages.map((message, index) => (
                            <div key={index}>
                                <div className={`flex gap-3 ${message.role === 'user' ? 'justify-end items-end' : 'items-start'}`}>
                                    {message.role === 'model' && (
                                        <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm">AI</div>
                                    )}
                                    <div className={`flex flex-col max-w-lg ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                                        {message.image && (
                                            <div className="mb-2 p-1 border border-slate-300 bg-slate-200 rounded-lg cursor-pointer" onClick={() => setPreviewImage(message.image!)}>
                                                <img src={message.image} alt="User upload" className="max-w-xs max-h-48 rounded-md" />
                                            </div>
                                        )}
                                        <div className={`relative group p-3 rounded-2xl ${message.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'}`}>
                                            {message.role === 'model' ? <ChatMessageRenderer text={message.text} /> : <p className="text-sm whitespace-pre-wrap">{message.text}</p>}
                                            {message.role === 'model' && (
                                                <button onClick={() => handlePlayAudio(message.text, index)} className="absolute -bottom-3 -right-3 h-6 w-6 bg-white rounded-full shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity" disabled={playingAudio !== null}>
                                                    {playingAudio === index ? <div className="h-2.5 w-2.5 bg-blue-500 rounded-full animate-pulse"></div> : <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-500" viewBox="0 0 20 20" fill="currentColor"><path d="M6.3 2.84A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.27l9.344-5.89a1.5 1.5 0 000-2.54L6.3 2.84z" /></svg>}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                {message.groundingSources && message.groundingSources.length > 0 && (
                                    <div className="mt-2 ml-11 flex flex-wrap gap-2">
                                        {message.groundingSources.map((source, i) => <GroundingSource key={i} source={source} index={i} />)}
                                    </div>
                                )}
                                {message.role === 'model' && !isLoading && message.suggestions && message.suggestions.length > 0 && (
                                    <div className="mt-3 ml-11 flex flex-wrap gap-2">
                                        {message.suggestions.map((suggestion, i) => (
                                            <button key={i} onClick={() => handleSuggestionClick(suggestion)} className="text-xs bg-slate-200 text-slate-700 rounded-full px-3 py-1.5 hover:bg-slate-300 transition-colors">
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                         {isLoading && (
                            <div className="flex gap-3">
                                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-sm">AI</div>
                                <div className="max-w-lg p-3 rounded-2xl bg-slate-100 text-slate-800 rounded-bl-none">
                                    <div className="flex items-center gap-2">
                                        <div className="h-2 w-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                        <div className="h-2 w-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                        <div className="h-2 w-2 bg-slate-400 rounded-full animate-bounce"></div>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                </div>
                <div className="p-4 border-t border-slate-200 bg-white rounded-b-xl">
                     {error && <p className="text-red-500 text-xs text-center mb-2">{error}</p>}
                    <div className="flex justify-center items-center gap-2 mb-2">
                        <label htmlFor="pro-mode" className="text-xs font-medium text-slate-500">Chế độ Suy nghĩ Chuyên sâu</label>
                        <Toggle checked={useProMode} onChange={setUseProMode} />
                    </div>
                    <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                         <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                         <button type="button" onClick={() => fileInputRef.current?.click()} className="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors" aria-label="Đính kèm ảnh">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
                         </button>
                         <div className="flex-1 flex flex-col items-center gap-2 p-2 bg-slate-50 border border-slate-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-colors">
                            {selectedImage && (
                                <div className="relative">
                                    <img src={selectedImage} alt="Preview" className="max-h-24 rounded-md" />
                                    <button type="button" onClick={() => { setSelectedImage(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="absolute -top-2 -right-2 bg-slate-700 text-white rounded-full h-5 w-5 flex items-center justify-center text-xs" aria-label="Xoá ảnh">&times;</button>
                                </div>
                            )}
                            <textarea ref={textareaRef} value={userInput} onChange={(e) => setUserInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(e); } }} placeholder="Hỏi bất cứ điều gì..." rows={1} className="w-full bg-transparent resize-none focus:outline-none text-sm text-slate-800 placeholder-slate-500" />
                        </div>
                        <Button type="submit" isLoading={isLoading} disabled={!userInput.trim() && !selectedImage} className="h-10">Gửi</Button>
                    </form>
                </div>
            </div>
        </>
    );
};

export default HomeTab;