
import React, { useState, useEffect } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import Textarea from './ui/Textarea';
import Select from './ui/Select';
import { IMAGE_STYLE_OPTIONS, ASPECT_RATIO_OPTIONS } from '../constants';
import { generateImagePrompt, generateImage, generateImageContextSuggestions, editImage } from '../services/geminiService';
import type { ImageFormData } from '../types';
import ImagePreviewModal from './ui/ImagePreviewModal';

interface ImageTabProps {
  prefilledPrompt: string | null;
  clearPrefilledPrompt: () => void;
}

const ImageTab: React.FC<ImageTabProps> = ({ prefilledPrompt, clearPrefilledPrompt }) => {
    const [formData, setFormData] = useState<ImageFormData>({
        initialIdea: 'Một du thuyền sang trọng đang đi qua Vịnh Hạ Long, Việt Nam vào lúc bình minh.',
        mainSubject: '',
        style: IMAGE_STYLE_OPTIONS[0],
        keyElements: '',
        aspectRatio: ASPECT_RATIO_OPTIONS[0],
    });
    const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
    const [selectedPrompt, setSelectedPrompt] = useState('');
    const [finalImage, setFinalImage] = useState('');
    const [editPrompt, setEditPrompt] = useState('');
    const [isSuggestionLoading, setIsSuggestionLoading] = useState(false);
    const [isPromptLoading, setIsPromptLoading] = useState(false);
    const [isImageLoading, setIsImageLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [error, setError] = useState('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    useEffect(() => {
        if (prefilledPrompt) {
          // Reset suggestions and clear form data to focus on the prefilled prompt
          setSuggestedPrompts([]);
          setFormData(prev => ({ ...prev, mainSubject: '', keyElements: '' }));
          
          setSelectedPrompt(prefilledPrompt);
          // Clear it so it doesn't re-fill on tab switch
          clearPrefilledPrompt();
        }
      }, [prefilledPrompt, clearPrefilledPrompt]);

    const handleInputChange = <T extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(e: React.ChangeEvent<T>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleGenerateSuggestions = async () => {
        if (!formData.initialIdea) return;
        setIsSuggestionLoading(true); setError('');
        try {
            const suggestions = await generateImageContextSuggestions(formData.initialIdea);
            const validStyle = IMAGE_STYLE_OPTIONS.includes(suggestions.style) ? suggestions.style : IMAGE_STYLE_OPTIONS[0];
            setFormData(prev => ({ ...prev, mainSubject: suggestions.mainSubject, style: validStyle, keyElements: suggestions.keyElements }));
        } catch (err) { setError('Đã có lỗi xảy ra khi tạo gợi ý.'); console.error(err); } 
        finally { setIsSuggestionLoading(false); }
    };

    const handleGeneratePrompt = async () => {
        setIsPromptLoading(true); setError(''); setFinalImage('');
        try {
            const prompts = await generateImagePrompt(formData);
            setSuggestedPrompts(prompts);
            if (prompts.length > 0) setSelectedPrompt(prompts[0]);
        } catch (err) { setError('Đã có lỗi xảy ra khi tạo gợi ý prompt.'); console.error(err); } 
        finally { setIsPromptLoading(false); }
    };
    
    const handleGenerateImage = async () => {
        if (!selectedPrompt) return;
        setIsImageLoading(true); setError('');
        try {
            const imageUrl = await generateImage(selectedPrompt, formData.aspectRatio);
            setFinalImage(imageUrl);
        } catch (err) { setError('Đã có lỗi xảy ra khi tạo hình ảnh.'); console.error(err); } 
        finally { setIsImageLoading(false); }
    };

    const handleEditImage = async () => {
        if (!editPrompt || !finalImage) return;
        setIsEditing(true); setError('');
        try {
            const editedImageUrl = await editImage(editPrompt, finalImage);
            setFinalImage(editedImageUrl);
            setEditPrompt('');
        } catch (err) { setError('Đã có lỗi xảy ra khi chỉnh sửa ảnh.'); console.error(err); } 
        finally { setIsEditing(false); }
    };

    return (
        <>
            <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="flex flex-col gap-6">
                    <Card step={1} title="Cung cấp ý tưởng ban đầu">
                        <p className="text-sm text-slate-500 -mt-2">Nêu ý tưởng tổng quan, AI của ABTRIP TRAVEL sẽ giúp bạn phân tích các chi tiết hình ảnh.</p>
                         <Textarea label="Ý tưởng của bạn" name="initialIdea" value={formData.initialIdea} onChange={handleInputChange} rows={3} placeholder="Ví dụ: Một chú mèo phi hành gia đang lướt ván trên dải ngân hà." />
                        <Button onClick={handleGenerateSuggestions} isLoading={isSuggestionLoading} className="w-full">Gợi ý từ AI</Button>
                    </Card>

                    <Card step={2} title="Tinh chỉnh chi tiết">
                        <p className="text-sm text-slate-500 -mt-2">AI đã phân tích ý tưởng của bạn. Hãy xem và chỉnh sửa nếu cần.</p>
                        <Textarea label="Chủ thể chính" name="mainSubject" value={formData.mainSubject} onChange={handleInputChange} rows={3} disabled={isSuggestionLoading} placeholder={isSuggestionLoading ? "AI đang phân tích..." : "Chủ thể chính của ảnh"} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Select label="Phong cách hình ảnh" name="style" value={formData.style} onChange={handleInputChange} options={IMAGE_STYLE_OPTIONS} disabled={isSuggestionLoading} />
                            <Select label="Tỷ lệ khung hình" name="aspectRatio" value={formData.aspectRatio} onChange={handleInputChange} options={ASPECT_RATIO_OPTIONS} disabled={isSuggestionLoading} />
                        </div>
                        <Textarea label="Các yếu tố quan trọng cần có" name="keyElements" value={formData.keyElements} onChange={handleInputChange} rows={3} disabled={isSuggestionLoading} placeholder={isSuggestionLoading ? "AI đang phân tích..." : "Bối cảnh, ánh sáng, màu sắc..."} />
                        <Button onClick={handleGeneratePrompt} isLoading={isPromptLoading} className="w-full" disabled={!formData.mainSubject}>Phân tích & Gợi ý 3 Hướng Prompt</Button>
                    </Card>
                </div>

                <div className="flex flex-col gap-6">
                    <Card step={3} title="Chọn & Tinh chỉnh Prompt">
                        <p className="text-sm text-slate-500 -mt-2">AI đã đề xuất 3 góc nhìn sáng tạo. Chọn một và tinh chỉnh nếu cần.</p>
                         <div className="space-y-2">
                            {isPromptLoading ? <p className="text-center p-4">Đang tạo các góc nhìn sáng tạo...</p> : 
                            suggestedPrompts.map((prompt, index) => (
                                <div key={index} onClick={() => setSelectedPrompt(prompt)} className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedPrompt === prompt ? 'bg-blue-100 border-blue-500 ring-2 ring-blue-500' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
                                    <p className="font-semibold text-sm text-slate-800">Góc nhìn {index + 1}</p>
                                    <p className="text-xs text-slate-600 line-clamp-2">{prompt}</p>
                                </div>
                            ))}
                        </div>
                        <Textarea placeholder="Prompt được chọn sẽ xuất hiện ở đây để bạn chỉnh sửa..." value={selectedPrompt} onChange={(e) => setSelectedPrompt(e.target.value)} rows={5} disabled={isPromptLoading && suggestedPrompts.length === 0} />
                    </Card>
                    
                    <Card step={4} title="Tạo & Chỉnh sửa Hình ảnh">
                        <p className="text-sm text-slate-500 -mt-2">Biến ý tưởng thành hình ảnh, sau đó tinh chỉnh bằng ngôn ngữ tự nhiên.</p>
                        <Button onClick={handleGenerateImage} isLoading={isImageLoading || isEditing} disabled={!selectedPrompt || isPromptLoading} variant="success" className="w-full">Tạo hình ảnh</Button>
                        <div className="mt-4 p-4 bg-slate-50 rounded-lg min-h-[250px] border border-slate-200 flex justify-center items-center">
                            {isImageLoading || isEditing ? <p>AI đang xử lý hình ảnh...</p> : finalImage ? <img src={finalImage} alt="Generated" className="max-w-full max-h-full object-contain rounded-md cursor-pointer" onClick={() => setPreviewImage(finalImage)} /> : 'Hình ảnh sẽ xuất hiện ở đây.'}
                        </div>
                        {finalImage && !isImageLoading && !isEditing && (
                            <div className="mt-4 space-y-2">
                                <Textarea placeholder="Yêu cầu chỉnh sửa (ví dụ: 'thêm bộ lọc retro', 'xóa người ở hậu cảnh')..." value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} rows={2} />
                                <Button onClick={handleEditImage} isLoading={isEditing} disabled={!editPrompt} className="w-full">Chỉnh sửa ảnh</Button>
                            </div>
                        )}
                        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                    </Card>
                </div>
            </div>
        </>
    );
};

export default ImageTab;