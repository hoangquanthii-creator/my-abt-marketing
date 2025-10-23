import React, { useState, useEffect, useRef } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import Textarea from './ui/Textarea';
import Input from './ui/Input';
import { generateVideoScenes, generateVideo, generateVideoContextSuggestions, analyzeVideoFrame } from '../services/geminiService';
import type { VideoFormData, VideoSceneConcept, ChatMessage } from '../types';
import ImagePreviewModal from './ui/ImagePreviewModal';

type VideoTabMode = 'create' | 'analyze';

const VideoTab: React.FC = () => {
    const [mode, setMode] = useState<VideoTabMode>('create');
    const [formData, setFormData] = useState<VideoFormData>({
        initialIdea: 'Tạo một video ngắn quảng bá chuyến du lịch Bali cho một gia đình trẻ, tập trung vào các hoạt động vui chơi cho trẻ em và không gian thư giãn cho cha mẹ.',
        mainTheme: '', mainScenes: '', atmosphere: '', targetAudience: '',
        analysisVideoFile: null, analysisMessages: [],
    });
    const [startImage, setStartImage] = useState<File | null>(null);
    const [sceneConcepts, setSceneConcepts] = useState<VideoSceneConcept[]>([]);
    const [selectedConcept, setSelectedConcept] = useState<VideoSceneConcept | null>(null);
    const [finalVideo, setFinalVideo] = useState('');
    const [isSuggestionLoading, setIsSuggestionLoading] = useState(false);
    const [isSceneLoading, setIsSceneLoading] = useState(false);
    const [isVideoLoading, setIsVideoLoading] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState('');
    const [hasApiKey, setHasApiKey] = useState(true); // Default to true to avoid initial flash
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const checkApiKey = async () => {
            if (window.aistudio && typeof window.aistudio.hasSelectedApiKey === 'function') {
                setHasApiKey(await window.aistudio.hasSelectedApiKey());
            }
        };
        checkApiKey();
    }, []);

    const handleSelectKey = async () => {
        if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
            await window.aistudio.openSelectKey();
            setHasApiKey(true);
        }
    };

    const handleInputChange = <T extends HTMLInputElement | HTMLTextAreaElement>(e: React.ChangeEvent<T>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleGenerateSuggestions = async () => {
        if (!formData.initialIdea) return;
        setIsSuggestionLoading(true); setError('');
        try {
            const suggestions = await generateVideoContextSuggestions(formData.initialIdea);
            setFormData(prev => ({ ...prev, ...suggestions }));
        } catch (err) { setError('Đã có lỗi xảy ra khi tạo gợi ý.'); console.error(err); } 
        finally { setIsSuggestionLoading(false); }
    };

    const handleAnalyzeScenes = async () => {
        setIsSceneLoading(true); setError(''); setSceneConcepts([]); setSelectedConcept(null); setFinalVideo('');
        try {
            setSceneConcepts(await generateVideoScenes(formData));
        } catch (err) { setError('Đã có lỗi xảy ra khi phân tích concept.'); console.error(err); } 
        finally { setIsSceneLoading(false); }
    };

    const fileToBase64 = (file: File): Promise<{ base64: string, mimeType: string }> =>
        new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const result = reader.result as string;
                const [header, base64] = result.split(',');
                const mimeType = header.match(/:(.*?);/)?.[1] || file.type;
                resolve({ base64, mimeType });
            };
            reader.onerror = error => reject(error);
        });

    const handleGenerateVideo = async (sceneDescription: string) => {
        setIsVideoLoading(true); setError(''); setFinalVideo('');
        try {
            const onApiKeyError = () => { setHasApiKey(false); setError("API key không hợp lệ. Vui lòng chọn key khác."); };
            let imagePayload;
            if (startImage) {
                const { base64, mimeType } = await fileToBase64(startImage);
                imagePayload = { imageBytes: base64, mimeType };
            }
            const videoUrl = await generateVideo(sceneDescription, setLoadingMessage, onApiKeyError, imagePayload);
            if (videoUrl) setFinalVideo(videoUrl);
        } catch (err) { setError('Đã có lỗi xảy ra khi tạo video.'); console.error(err); } 
        finally { setIsVideoLoading(false); setLoadingMessage(''); }
    };

    const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setFormData(prev => ({ ...prev, analysisVideoFile: file, analysisMessages: [] }));
    };

    const handleAnalyzeSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const userInput = formData.mainTheme; // Reusing this field for analysis prompt
        if (!userInput || !formData.analysisVideoFile || isAnalyzing) return;

        setIsAnalyzing(true);
        setError('');
        
        let frameBase64Url: string | null = null;
        if (formData.analysisMessages.length === 0) { // Only extract frame on first message
            frameBase64Url = await new Promise((resolve) => {
                if (videoRef.current && canvasRef.current) {
                    const video = videoRef.current;
                    const canvas = canvasRef.current;
                    video.onseeked = () => {
                        canvas.width = video.videoWidth;
                        canvas.height = video.videoHeight;
                        canvas.getContext('2d')?.drawImage(video, 0, 0);
                        resolve(canvas.toDataURL('image/jpeg'));
                    };
                    video.currentTime = 0.1; // Seek to the first frame
                } else {
                    resolve(null);
                }
            });
        }
        
        const newUserMessage: ChatMessage = { role: 'user', text: userInput, image: frameBase64Url };
        const newMessages = [...formData.analysisMessages, newUserMessage];
        setFormData(prev => ({ ...prev, analysisMessages: newMessages, mainTheme: '' }));

        try {
            const responseText = await analyzeVideoFrame(newMessages);
            setFormData(prev => ({ ...prev, analysisMessages: [...prev.analysisMessages, { role: 'model', text: responseText }] }));
        } catch (err) { setError('Đã có lỗi xảy ra khi phân tích video.'); console.error(err); } 
        finally { setIsAnalyzing(false); }
    };
    
    const renderCreateMode = () => (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="flex flex-col gap-6">
                <Card step={1} title="Cung cấp ý tưởng ban đầu">
                    <Textarea label="Ý tưởng video của bạn" name="initialIdea" value={formData.initialIdea} onChange={handleInputChange} rows={3}/>
                    <Button onClick={handleGenerateSuggestions} isLoading={isSuggestionLoading} className="w-full">Gợi ý từ AI</Button>
                </Card>

                <Card step={2} title="Tinh chỉnh chi tiết">
                    <Textarea label="Chủ đề chính" name="mainTheme" value={formData.mainTheme} onChange={handleInputChange} rows={2} disabled={isSuggestionLoading} />
                    <Textarea label="Các cảnh/khoảnh khắc chính" name="mainScenes" value={formData.mainScenes} onChange={handleInputChange} rows={3} disabled={isSuggestionLoading} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Không khí/Cảm xúc" name="atmosphere" value={formData.atmosphere} onChange={handleInputChange} disabled={isSuggestionLoading} />
                        <Input label="Đối tượng khán giả" name="targetAudience" value={formData.targetAudience} onChange={handleInputChange} disabled={isSuggestionLoading} />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-600 mb-1">Ảnh bắt đầu (Tùy chọn)</label>
                        <input type="file" accept="image/*" onChange={(e) => setStartImage(e.target.files?.[0] || null)} className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"/>
                    </div>
                    <Button onClick={handleAnalyzeScenes} isLoading={isSceneLoading} className="w-full" disabled={!formData.mainTheme}>Phân tích & Gợi ý 3 Concept</Button>
                </Card>

                <Card step={3} title="Chọn Concept & Tạo Video">
                    {isSceneLoading && <p>Đang phân tích và tạo hình ảnh xem trước...</p>}
                    {!isSceneLoading && sceneConcepts.length > 0 && !selectedConcept && (
                        <div className="space-y-4">
                            {sceneConcepts.map((concept, index) => (
                                <div key={index} onClick={() => setSelectedConcept(concept)} className="bg-slate-50 rounded-lg border border-slate-200 cursor-pointer hover:border-blue-500 hover:ring-2 hover:ring-blue-500 group overflow-hidden">
                                    <img src={concept.previewImageUrl} alt={concept.title} className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300" onClick={(e) => { e.stopPropagation(); setPreviewImage(concept.previewImageUrl); }}/>
                                    <div className="p-4"><h3 className="font-semibold">{concept.title}</h3><p className="text-sm text-slate-600 mt-1">{concept.description}</p></div>
                                </div>
                            ))}
                        </div>
                    )}
                    {!isSceneLoading && selectedConcept && (
                        <>
                        <div className="flex justify-between items-center -mt-2 mb-2">
                            <p className="text-sm text-slate-500">Tạo video cho: <strong>{selectedConcept.title}</strong></p>
                            <button onClick={() => setSelectedConcept(null)} className="text-sm text-blue-600 hover:underline">&larr; Quay lại</button>
                        </div>
                        <div className="space-y-3 max-h-80 overflow-y-auto">
                            {selectedConcept.scenes.map(scene => (
                                <div key={scene.id} className="p-3 bg-slate-50 rounded-lg border flex items-center justify-between gap-4">
                                    <p className="text-sm flex-1"><strong>Cảnh {scene.id}:</strong> {scene.description}</p>
                                    <Button onClick={() => handleGenerateVideo(scene.description)} disabled={isVideoLoading} variant="secondary" className="px-3 py-1 text-sm !bg-slate-600">Tạo Video</Button>
                                </div>
                            ))}
                        </div>
                        </>
                    )}
                </Card>
            </div>
            
            <div className="flex flex-col gap-6">
                <Card step={4} title="Xem lại Video">
                    <div className="mt-4 p-4 bg-slate-100 rounded-lg min-h-[400px] flex justify-center items-center">
                        {isVideoLoading ? <div className="text-center"><p className="font-semibold">{loadingMessage}</p><div className="w-full bg-gray-200 rounded-full h-2.5 mt-4"><div className="bg-blue-600 h-2.5 rounded-full animate-pulse"></div></div></div> : finalVideo ? <video src={finalVideo} controls autoPlay className="max-w-full max-h-full" /> : 'Video sẽ xuất hiện ở đây.'}
                    </div>
                     {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                </Card>
            </div>
        </div>
    );

    const renderAnalyzeMode = () => (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card step={1} title="Tải lên và Phân tích Video">
                {!formData.analysisVideoFile ? (
                    <>
                    <p className="text-sm text-slate-500 -mt-2">Tải lên một video để AI phân tích và trả lời câu hỏi của bạn về nội dung của nó.</p>
                    <Input label="Chọn file video" type="file" accept="video/*" onChange={handleVideoFileChange} />
                    </>
                ) : (
                    <div className="space-y-4">
                        <video ref={videoRef} src={URL.createObjectURL(formData.analysisVideoFile)} controls className="w-full rounded-lg" />
                        <canvas ref={canvasRef} className="hidden" />
                        <button onClick={() => setFormData(p => ({...p, analysisVideoFile: null, analysisMessages: []}))} className="text-sm text-blue-600 hover:underline">Chọn video khác</button>
                        <div className="h-[300px] overflow-y-auto space-y-4 p-2 border rounded-md">
                            {formData.analysisMessages.map((msg, idx) => (
                                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : ''}`}><div className={`p-2 rounded-lg ${msg.role === 'user' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}>{msg.text}</div></div>
                            ))}
                        </div>
                        <form onSubmit={handleAnalyzeSubmit} className="flex gap-2">
                             <Textarea name="mainTheme" value={formData.mainTheme} onChange={handleInputChange} placeholder="Hỏi AI về video này..." rows={2} />
                             <Button type="submit" isLoading={isAnalyzing}>Gửi</Button>
                        </form>
                    </div>
                )}
            </Card>
        </div>
    );
    
    return (
        <>
            <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />
            <div>
                <div className="mb-6 flex items-center gap-4 p-1 bg-slate-200 rounded-lg max-w-xs">
                    <button onClick={() => setMode('create')} className={`w-full py-2 text-sm font-semibold rounded-md ${mode === 'create' ? 'bg-white shadow' : 'text-slate-600'}`}>Tạo Video</button>
                    <button onClick={() => setMode('analyze')} className={`w-full py-2 text-sm font-semibold rounded-md ${mode === 'analyze' ? 'bg-white shadow' : 'text-slate-600'}`}>Phân tích Video</button>
                </div>
                 {!hasApiKey && mode === 'create' ? (
                     <div className="flex flex-col items-center justify-center text-center p-8 bg-white rounded-lg shadow-sm border">
                        <h2 className="text-xl font-bold mb-2">Yêu cầu API Key</h2>
                        <p className="text-slate-600 mb-6 max-w-md">Để tạo video, bạn cần chọn một API Key đã kích hoạt thanh toán. Xem chi tiết tại <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="text-blue-600">đây</a>.</p>
                        <Button onClick={handleSelectKey}>Chọn API Key</Button>
                        {error && <p className="text-red-500 text-sm mt-4">{error}</p>}
                    </div>
                ) : mode === 'create' ? renderCreateMode() : renderAnalyzeMode()}
            </div>
        </>
    );
};

export default VideoTab;