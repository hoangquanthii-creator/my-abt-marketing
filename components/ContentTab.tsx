
import React, { useState } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import Textarea from './ui/Textarea';
import Select from './ui/Select';
import { CONTENT_FORMAT_OPTIONS, TONE_OF_VOICE_OPTIONS, POST_FORMAT_OPTIONS } from '../constants';
import { generateContentPrompt, generateMarketingContent, generateContextSuggestions } from '../services/geminiService';
import type { ContentFormData } from '../types';

const ContentTab: React.FC = () => {
    const [formData, setFormData] = useState<ContentFormData>({
        initialIdea: 'Quảng bá một tour du lịch "Thiên đường Bali" 7 ngày, trải nghiệm văn hóa độc đáo, bãi biển tuyệt đẹp và ẩm thực địa phương phong phú, hướng tới các gia đình có con nhỏ.',
        format: CONTENT_FORMAT_OPTIONS[0],
        productDescription: '',
        targetAudience: '',
        sellingPoints: '',
        toneOfVoice: TONE_OF_VOICE_OPTIONS[0],
        postFormat: POST_FORMAT_OPTIONS[0]
    });
    const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
    const [selectedPrompt, setSelectedPrompt] = useState('');
    const [finalContent, setFinalContent] = useState('');
    const [isSuggestionLoading, setIsSuggestionLoading] = useState(false);
    const [isPromptLoading, setIsPromptLoading] = useState(false);
    const [isContentLoading, setIsContentLoading] = useState(false);
    const [error, setError] = useState('');

    const handleInputChange = <T extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        e: React.ChangeEvent<T>
    ) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };
    
    const handleGenerateSuggestions = async () => {
        if (!formData.initialIdea) return;
        setIsSuggestionLoading(true);
        setError('');
        try {
            const suggestions = await generateContextSuggestions(formData.initialIdea);
            setFormData(prev => ({
                ...prev,
                ...suggestions,
            }));
        } catch (err) {
            setError('Đã có lỗi xảy ra khi tạo gợi ý nội dung.');
            console.error(err);
        } finally {
            setIsSuggestionLoading(false);
        }
    };

    const handleGeneratePrompt = async () => {
        setIsPromptLoading(true);
        setError('');
        setFinalContent('');
        try {
            const prompts = await generateContentPrompt(formData);
            setSuggestedPrompts(prompts);
            if (prompts.length > 0) {
                setSelectedPrompt(prompts[0]);
            }
        } catch (err) {
            setError('Đã có lỗi xảy ra khi tạo gợi ý prompt.');
            console.error(err);
        } finally {
            setIsPromptLoading(false);
        }
    };

    const handleGenerateContent = async () => {
        if (!selectedPrompt) return;
        setIsContentLoading(true);
        setError('');
        try {
            const content = await generateMarketingContent(selectedPrompt);
            setFinalContent(content);
        } catch (err) {
            setError('Đã có lỗi xảy ra khi tạo nội dung.');
            console.error(err);
        } finally {
            setIsContentLoading(false);
        }
    };
    
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="flex flex-col gap-6">
                <Card step={1} title="Cung cấp ý tưởng ban đầu">
                    <p className="text-sm text-slate-500 -mt-2">Chỉ cần nêu ý tưởng tổng quan, AI của ABTRIP TRAVEL sẽ giúp bạn phân tích các chi tiết.</p>
                     <Textarea 
                        label="Ý tưởng của bạn"
                        name="initialIdea" 
                        value={formData.initialIdea} 
                        onChange={handleInputChange} 
                        rows={4}
                        placeholder="Ví dụ: Lên kế hoạch quảng bá cho một quán cà phê mới mở, tập trung vào không gian yên tĩnh và hạt cà phê rang xay tại chỗ."
                    />
                    <Button onClick={handleGenerateSuggestions} isLoading={isSuggestionLoading} className="w-full">
                       Gợi ý từ AI
                    </Button>
                </Card>

                <Card step={2} title="Tinh chỉnh bối cảnh">
                    <p className="text-sm text-slate-500 -mt-2">AI đã phân tích ý tưởng của bạn. Hãy xem và chỉnh sửa nếu cần.</p>
                    <Select label="Chọn định dạng" name="format" value={formData.format} onChange={handleInputChange} options={CONTENT_FORMAT_OPTIONS} />
                    <Textarea label="Mô tả Tour/Sản phẩm" name="productDescription" value={formData.productDescription} onChange={handleInputChange} rows={3} disabled={isSuggestionLoading} placeholder={isSuggestionLoading ? "AI đang phân tích..." : ""} />
                    <Textarea label="Mô tả khách hàng mục tiêu" name="targetAudience" value={formData.targetAudience} onChange={handleInputChange} rows={2} disabled={isSuggestionLoading} placeholder={isSuggestionLoading ? "AI đang phân tích..." : ""} />
                    <Textarea label="Điểm bán hàng chính cần nhấn mạnh" name="sellingPoints" value={formData.sellingPoints} onChange={handleInputChange} rows={2} disabled={isSuggestionLoading} placeholder={isSuggestionLoading ? "AI đang phân tích..." : ""}/>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select label="Văn phong" name="toneOfVoice" value={formData.toneOfVoice} onChange={handleInputChange} options={TONE_OF_VOICE_OPTIONS} />
                        <Select label="Định dạng bài viết" name="postFormat" value={formData.postFormat} onChange={handleInputChange} options={POST_FORMAT_OPTIONS} />
                    </div>
                    <Button 
                        onClick={handleGeneratePrompt} 
                        isLoading={isPromptLoading} 
                        className="w-full"
                        disabled={!formData.productDescription}
                    >
                        Phân tích & Gợi ý 3 Hướng Prompt
                    </Button>
                </Card>
            </div>

            <div className="flex flex-col gap-6">
                 <Card step={3} title="Chọn & Tinh chỉnh Prompt">
                    <p className="text-sm text-slate-500 -mt-2">AI đã đề xuất 3 hướng tiếp cận. Chọn một hướng và tinh chỉnh nếu cần.</p>
                    <div className="space-y-2">
                        {isPromptLoading ? (
                            <div className="text-center p-4">
                                <p>Đang tạo các hướng tiếp cận...</p>
                            </div>
                        ) : (
                        suggestedPrompts.map((prompt, index) => (
                            <div
                            key={index}
                            onClick={() => setSelectedPrompt(prompt)}
                            className={`p-3 rounded-lg border cursor-pointer transition-all ${
                                selectedPrompt === prompt
                                ? 'bg-blue-100 border-blue-500 ring-2 ring-blue-500'
                                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                            }`}
                            >
                            <p className="font-semibold text-sm text-slate-800">Hướng tiếp cận {index + 1}</p>
                            <p className="text-xs text-slate-600 line-clamp-2">{prompt}</p>
                            </div>
                        ))
                        )}
                    </div>
                    <Textarea 
                        placeholder="Prompt được chọn sẽ xuất hiện ở đây để bạn chỉnh sửa..." 
                        value={selectedPrompt}
                        onChange={(e) => setSelectedPrompt(e.target.value)}
                        rows={5}
                        disabled={suggestedPrompts.length === 0 || isPromptLoading}
                    />
                </Card>
                
                <Card step={4} title="Tạo nội dung">
                    <p className="text-sm text-slate-500 -mt-2">Sử dụng prompt đã chọn để tạo ra nội dung cuối cùng.</p>
                    <Button 
                        onClick={handleGenerateContent} 
                        isLoading={isContentLoading}
                        disabled={!selectedPrompt || isPromptLoading}
                        variant="success" 
                        className="w-full"
                    >
                        Tạo nội dung
                    </Button>
                     <div className="mt-4 p-4 bg-slate-50 rounded-lg min-h-[200px] border border-slate-200 whitespace-pre-wrap text-sm text-slate-700">
                        {isContentLoading ? <div className="flex justify-center items-center h-full"><p>Đang tạo nội dung...</p></div> : finalContent || 'Nội dung sẽ xuất hiện ở đây.'}
                     </div>
                     {error && <p className="text-red-500 text-sm">{error}</p>}
                </Card>
            </div>
        </div>
    );
};

export default ContentTab;
