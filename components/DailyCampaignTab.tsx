import React, { useState } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import Input from './ui/Input';
import { generateContentCalendar, generateArticleForCampaign, generateIllustrativeImages, generateVideoPromptForCampaign, generateVideo } from '../services/geminiService';
import type { ContentCalendarDay, DailyProductionResult } from '../types';
import { PLATFORM_OPTIONS } from '../constants';
import CheckboxGroup from './ui/CheckboxGroup';
import Modal from './ui/Modal';
import Textarea from './ui/Textarea';
import ImagePreviewModal from './ui/ImagePreviewModal';

const DailyCampaignTab: React.FC = () => {
    const [monthlyTheme, setMonthlyTheme] = useState('Tháng 7: Khám phá vẻ đẹp hoang sơ của Hà Giang');
    const [platforms, setPlatforms] = useState<string[]>(['Facebook', 'Instagram']);
    const [calendar, setCalendar] = useState<ContentCalendarDay[]>([]);
    const [productionResult, setProductionResult] = useState<DailyProductionResult>({ article: null, illustrativeImages: [], videoPrompt: null });
    
    const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);
    const [productionStep, setProductionStep] = useState<string | null>(null); // 'article', 'images', 'video_prompt', 'video'
    const [videoProductionMessage, setVideoProductionMessage] = useState('');
    const [finalVideoUrl, setFinalVideoUrl] = useState<string | null>(null);
    
    const [isEditingDay, setIsEditingDay] = useState<ContentCalendarDay | null>(null);
    const [editedDay, setEditedDay] = useState<ContentCalendarDay | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const [error, setError] = useState('');
    const [hasApiKey, setHasApiKey] = useState(true); 

    const handleGenerateCalendar = async () => {
        if (!monthlyTheme || platforms.length === 0) return;
        setIsLoadingCalendar(true);
        setError('');
        setCalendar([]);
        setProductionResult({ article: null, illustrativeImages: [], videoPrompt: null });
        setFinalVideoUrl(null);
        try {
            const result = await generateContentCalendar(monthlyTheme, platforms);
            setCalendar(result);
        } catch (err) {
            setError('Đã xảy ra lỗi khi tạo lịch nội dung.');
            console.error(err);
        } finally {
            setIsLoadingCalendar(false);
        }
    };

    const handleProduceToday = async () => {
        const todaysPlan = calendar[0]; // For simplicity, always produce for Day 1
        if (!todaysPlan) {
            setError('Không tìm thấy kế hoạch. Vui lòng tạo lịch trước.');
            return;
        }

        setError('');
        setProductionResult({ article: null, illustrativeImages: [], videoPrompt: null });
        setFinalVideoUrl(null);

        try {
            // Step 1: Generate Article
            setProductionStep('article');
            const article = await generateArticleForCampaign(todaysPlan.post_topic, platforms);
            setProductionResult(prev => ({ ...prev, article }));

            // Step 2: Generate Images
            setProductionStep('images');
            const images = await generateIllustrativeImages(todaysPlan.image_idea);
            setProductionResult(prev => ({ ...prev, illustrativeImages: images }));

            // Step 3: Generate Video Prompt
            setProductionStep('video_prompt');
            const videoPrompt = await generateVideoPromptForCampaign(todaysPlan.video_idea);
            setProductionResult(prev => ({ ...prev, videoPrompt }));

        } catch (err) {
            setError('Đã xảy ra lỗi trong quá trình sản xuất nội dung.');
            console.error(err);
        } finally {
            setProductionStep(null);
        }
    };
    
    const handleCreateVideoManually = async () => {
        if (!productionResult.videoPrompt) return;
        setProductionStep('video');
        setFinalVideoUrl(null);
        setError('');
        try {
            const onApiKeyError = () => { setHasApiKey(false); setError("API key không hợp lệ. Vui lòng chọn key khác ở tab Video."); };
            const videoUrl = await generateVideo(productionResult.videoPrompt, setVideoProductionMessage, onApiKeyError);
            if (videoUrl) {
                setFinalVideoUrl(videoUrl);
            }
        } catch (err) {
             setError('Đã xảy ra lỗi khi tạo video.');
             console.error(err);
        } finally {
            setProductionStep(null);
            setVideoProductionMessage('');
        }
    };

    const handleEditDay = (day: ContentCalendarDay) => {
        setEditedDay(day);
        setIsEditingDay(day);
    };

    const handleSaveEdit = () => {
        if (editedDay) {
            setCalendar(calendar.map(d => d.id === editedDay.id ? editedDay : d));
            setIsEditingDay(null);
            setEditedDay(null);
        }
    };

    return (
        <>
            <ImagePreviewModal imageUrl={previewImage} onClose={() => setPreviewImage(null)} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* --- Left Column: Strategy & Calendar --- */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Card step={1} title="Lên chiến lược tháng">
                        <Input label="Chủ đề tháng" id="monthlyTheme" value={monthlyTheme} onChange={(e) => setMonthlyTheme(e.target.value)} />
                        <CheckboxGroup label="Chọn nền tảng" options={PLATFORM_OPTIONS} selectedOptions={platforms} onChange={setPlatforms} />
                        <Button onClick={handleGenerateCalendar} isLoading={isLoadingCalendar} className="w-full">Lên Lịch Nội dung</Button>
                    </Card>

                    {calendar.length > 0 && (
                         <Card step={2} title="Lịch nội dung & Tinh chỉnh">
                             <div className="space-y-3 max-h-[500px] overflow-y-auto">
                                {calendar.map(day => (
                                    <div key={day.id} className="p-3 bg-slate-50 rounded-lg border">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-bold text-sm text-slate-800">Ngày {day.day}</p>
                                                <p className="text-xs mt-1 text-slate-600"><strong>Bài viết:</strong> {day.post_topic}</p>
                                                <p className="text-xs mt-1 text-slate-600"><strong>Hình ảnh:</strong> {day.image_idea}</p>
                                                <p className="text-xs mt-1 text-slate-600"><strong>Video:</strong> {day.video_idea}</p>
                                            </div>
                                            <button onClick={() => handleEditDay(day)} className="text-xs font-semibold text-blue-600 hover:underline">Sửa</button>
                                        </div>
                                    </div>
                                ))}
                             </div>
                         </Card>
                    )}
                </div>

                {/* --- Right Column: Production --- */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                     <Card step={3} title="Sản xuất & Phê duyệt">
                        <p className="text-sm text-slate-500 -mt-2">Chọn một ngày từ lịch và nhấn nút để AI sản xuất nội dung theo từng giai đoạn.</p>
                         <Button onClick={handleProduceToday} isLoading={!!productionStep} disabled={calendar.length === 0} variant="success" className="w-full py-4 text-base">
                           Sản xuất cho ngày đầu tiên
                        </Button>
                        {error && <p className="text-red-500 text-sm text-center">{error}</p>}
                     </Card>

                     {(productionStep || productionResult.article) && (
                        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-6">
                            <h2 className="text-xl font-bold text-slate-800">Kết quả sản xuất</h2>
                            
                            {/* Article Section */}
                            <div>
                                <h3 className="font-semibold mb-2">Giai đoạn 1: Bài viết</h3>
                                <div className="p-4 bg-slate-50 rounded-lg border max-h-72 overflow-y-auto whitespace-pre-wrap text-sm">
                                    {productionStep === 'article' ? "AI đang viết bài..." : productionResult.article || "Chưa có bài viết."}
                                </div>
                            </div>

                            {/* Images Section */}
                            <div>
                                <h3 className="font-semibold mb-2">Giai đoạn 2: Hình ảnh minh họa (4 ảnh)</h3>
                                 <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2">
                                     {productionStep === 'images' ? Array(4).fill(0).map((_, i) => <div key={i} className="aspect-square bg-slate-200 rounded-lg animate-pulse"></div>) : 
                                     productionResult.illustrativeImages.map((imgUrl, i) => (
                                         <img key={i} src={imgUrl} alt={`Illustrative image ${i+1}`} className="aspect-square w-full h-full object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setPreviewImage(imgUrl)} />
                                     ))}
                                 </div>
                            </div>
                            
                            {/* Video Prompt Section */}
                            <div>
                                <h3 className="font-semibold mb-2">Giai đoạn 3: Prompt Video & Tạo thủ công</h3>
                                <Textarea value={productionStep === 'video_prompt' ? "AI đang tạo prompt video..." : productionResult.videoPrompt || "Chưa có prompt video."} readOnly rows={4} />
                                {productionResult.videoPrompt && !finalVideoUrl && (
                                    <Button onClick={handleCreateVideoManually} isLoading={productionStep === 'video'} disabled={!hasApiKey} className="w-full mt-2">
                                        Tạo Video Thủ công
                                    </Button>
                                )}
                                {!hasApiKey && <p className="text-amber-600 text-xs text-center mt-2">Cần API Key hợp lệ để tạo video. Vui lòng thiết lập ở tab "Thiết kế Video".</p>}
                            </div>

                             {/* Final Video Display */}
                             {productionStep === 'video' && (
                                 <div className="text-center p-4 bg-slate-50 rounded-lg">
                                    <p className="font-semibold">{videoProductionMessage || "AI đang dựng video..."}</p>
                                    <div className="w-full bg-gray-200 rounded-full h-2.5 mt-2"><div className="bg-blue-600 h-2.5 rounded-full animate-pulse"></div></div>
                                 </div>
                             )}
                            {finalVideoUrl && (
                                <div className="bg-slate-100 rounded-lg aspect-video flex items-center justify-center">
                                    <video src={finalVideoUrl} controls autoPlay className="w-full h-full rounded-lg" />
                                </div>
                            )}
                        </div>
                     )}
                </div>
            </div>

            {isEditingDay && editedDay && (
                <Modal isOpen={!!isEditingDay} onClose={() => setIsEditingDay(null)} title={`Chỉnh sửa kế hoạch Ngày ${isEditingDay.day}`}>
                    <div className="space-y-4">
                        <Textarea 
                            label="Chủ đề bài viết"
                            rows={3}
                            value={editedDay.post_topic}
                            onChange={(e) => setEditedDay({...editedDay, post_topic: e.target.value})}
                        />
                         <Textarea 
                            label="Ý tưởng video"
                            rows={3}
                            value={editedDay.video_idea}
                            onChange={(e) => setEditedDay({...editedDay, video_idea: e.target.value})}
                        />
                        <Textarea 
                            label="Ý tưởng hình ảnh (cho 4 ảnh)"
                            rows={3}
                            value={editedDay.image_idea}
                            onChange={(e) => setEditedDay({...editedDay, image_idea: e.target.value})}
                        />
                        <div className="flex justify-end gap-2">
                             <Button variant="secondary" onClick={() => setIsEditingDay(null)} className="!bg-slate-200 !text-slate-700">Huỷ</Button>
                             <Button onClick={handleSaveEdit}>Lưu thay đổi</Button>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
};

export default DailyCampaignTab;