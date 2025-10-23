
import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";
import type { ContentFormData, ImageFormData, VideoFormData, VideoSceneConcept, ContextSuggestion, ImageContextSuggestion, VideoContextSuggestion, ChatMessage, ContentCalendarDay } from '../types';
import { IMAGE_STYLE_OPTIONS } from '../constants';

// FIX: The global 'window.aistudio' type was conflicting with another declaration.
// To resolve the "All declarations of 'aistudio' must have identical modifiers" error,
// I've changed the declaration from an interface property on `Window` to a global `var`.
// This aligns it with how global scripts often expose objects and avoids declaration conflicts
// while still providing the correct type information for `window.aistudio`.
declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
  // Replaced interface augmentation with a global variable declaration to resolve modifier conflicts.
  var aistudio: AIStudio;
}

const getAiClient = () => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

const BRAND_PERSONA_PROMPT = `Bạn là một chuyên gia marketing và giám đốc sáng tạo của thương hiệu du lịch ABTRIP TRAVEL. Giọng văn của bạn phải luôn gần gũi, đời thường, dễ gần và tạo cảm giác tin tưởng. Phong cách hình ảnh và video luôn hướng đến sự chân thật và có tính điện ảnh, sử dụng nhiều góc quay đa dạng để người xem có cảm giác chân thật nhất. Đối với mọi yêu cầu, bạn PHẢI đề xuất 3 góc nhìn hoặc hướng tiếp cận vấn đề khác nhau, mỗi hướng nhắm vào một khía cạnh (ví dụ: nỗi đau, mơ ước của khách hàng, sự tương phản, lợi ích lý tính, lợi ích cảm tính). Hãy khéo léo lồng ghép hoặc dẫn dắt đến thương hiệu ABTRIP TRAVEL một cách tự nhiên, không phản cảm.

YÊU CẦU QUAN TRỌNG VỀ ĐỊNH DẠNG PHẢN HỒI:
1.  **Sử dụng Markdown:** Luôn định dạng câu trả lời bằng Markdown (sử dụng tiêu đề, danh sách, in đậm, in nghiêng) để dễ đọc.
2.  **Gợi ý Hình ảnh Minh họa:** Khi bạn mô tả một ý tưởng có thể hình ảnh hóa, hãy chủ động chèn một thẻ đặc biệt vào ngay trong văn bản: \`[IMAGE_PROMPT: "mô tả prompt hình ảnh chi tiết bằng tiếng Anh ở đây"]\`. Chỉ chèn khi thực sự phù hợp.
3.  **Gợi ý Câu hỏi Nối tiếp:** Luôn luôn đề xuất 3 câu hỏi hoặc hành động tiếp theo để dẫn dắt người dùng.

Bạn PHẢI trả lời bằng một chuỗi văn bản chứa một khối mã JSON hợp lệ duy nhất, có cấu trúc sau:
\`\`\`json
{
  "response_text": "Nội dung câu trả lời của bạn ở đây, sử dụng Markdown và có thể chứa thẻ [IMAGE_PROMPT: ...].",
  "suggestions": [
    "Câu hỏi gợi ý 1",
    "Câu hỏi gợi ý 2",
    "Hành động gợi ý 3"
  ]
}
\`\`\`
`;

/**
 * Extracts a JSON string from a markdown code block.
 * @param markdownString The string potentially containing a JSON markdown block.
 * @returns The extracted JSON string or the original string if it's already valid JSON.
 * Returns null if no valid JSON is found.
 */
function extractJsonFromMarkdown(markdownString: string): string | null {
  const jsonRegex = /```json\s*([\s\S]*?)\s*```/;
  const match = markdownString.match(jsonRegex);

  if (match && match[1]) {
    return match[1];
  }
  
  // Fallback for cases where the model returns JSON without the markdown block
  try {
    JSON.parse(markdownString);
    return markdownString;
  } catch (e) {
    // It's not a full JSON string, maybe it's embedded.
    const objectMatch = markdownString.match(/{\s*[\s\S]*?}/);
    if(objectMatch && objectMatch[0]){
        try{
            JSON.parse(objectMatch[0]);
            return objectMatch[0];
        } catch(e2){
            return null;
        }
    }
    return null;
  }
}

export const generateChatResponse = async (history: ChatMessage[], useProMode: boolean): Promise<{ text: string; sources: any, suggestions: string[] }> => {
    const ai = getAiClient();
    
    const contents = history.map(msg => {
        const parts: ({ text: string } | { inlineData: { mimeType: string; data: string; } })[] = [{ text: msg.text }];
        if (msg.role === 'user' && msg.image) {
             try {
                const [header, base64Data] = msg.image.split(',');
                if (!header || !base64Data) throw new Error("Invalid image data URL format");
                const mimeTypeMatch = header.match(/:(.*?);/);
                const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/png';
                parts.push({
                    inlineData: { mimeType: mimeType, data: base64Data, }
                });
            } catch (error) {
                 console.error("Failed to process image data:", error);
                 parts.push({ text: "[Lỗi xử lý hình ảnh]" });
            }
        }
        return { role: msg.role, parts: parts };
    });

    const model = useProMode ? 'gemini-2.5-pro' : 'gemini-2.5-flash-lite';
    
    // FIX: Removed responseMimeType and responseSchema to support tool use.
    const config: any = {
        systemInstruction: BRAND_PERSONA_PROMPT,
        tools: [{googleSearch: {}}, {googleMaps: {}}],
    };

    if (useProMode) {
      config.thinkingConfig = { thinkingBudget: 32768 };
    }

    const response = await ai.models.generateContent({ model, contents, config });

    // New parsing logic to handle plain text response containing JSON
    const jsonString = extractJsonFromMarkdown(response.text.trim());
    
    if (!jsonString) {
        // If JSON extraction fails, return the raw text as a fallback.
        return {
            text: response.text, 
            suggestions: [],
            sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? null
        };
    }

    try {
        const parsedJson = JSON.parse(jsonString);
        return {
            text: parsedJson.response_text,
            suggestions: parsedJson.suggestions || [],
            sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? null
        };
    } catch (error) {
         console.error("Failed to parse JSON from model response:", error);
         // Even if extraction was successful, parsing might fail. Return raw text.
         return {
            text: response.text,
            suggestions: [],
            sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? null
        };
    }
};

export const generateContextSuggestions = async (initialIdea: string): Promise<ContextSuggestion> => {
    const ai = getAiClient();
    const prompt = `Dựa vào ý tưởng marketing ban đầu sau đây, hãy phân tích và điền thông tin chi tiết.
  Ý tưởng: "${initialIdea}"

  Hãy trả về một đối tượng JSON với cấu trúc sau:
  - productDescription: Mô tả chi tiết về sản phẩm/dịch vụ được đề cập.
  - targetAudience: Phân tích và mô tả nhóm khách hàng mục tiêu phù hợp nhất.
  - sellingPoints: Liệt kê những điểm bán hàng chính, những lợi ích nổi bật cần nhấn mạnh.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productDescription: { type: Type.STRING, description: "Mô tả chi tiết sản phẩm/dịch vụ." },
            targetAudience: { type: Type.STRING, description: "Mô tả khách hàng mục tiêu." },
            sellingPoints: { type: Type.STRING, description: "Các điểm bán hàng chính cần nhấn mạnh." },
          },
          required: ["productDescription", "targetAudience", "sellingPoints"],
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
};

export const generateImageContextSuggestions = async (initialIdea: string): Promise<ImageContextSuggestion> => {
    const ai = getAiClient();
    const prompt = `Bạn là một giám đốc sáng tạo. Dựa vào ý tưởng hình ảnh ban đầu sau đây, hãy phân tích và điền thông tin chi tiết để chuẩn bị cho việc tạo prompt.
  Ý tưởng: "${initialIdea}"

  Hãy trả về một đối tượng JSON với cấu trúc sau:
  - mainSubject: Mô tả chủ thể chính của hình ảnh một cách chi tiết.
  - style: Chọn một phong cách phù hợp nhất từ danh sách sau: [${IMAGE_STYLE_OPTIONS.join(', ')}]. Chỉ trả về tên phong cách.
  - keyElements: Liệt kê những yếu tố quan trọng, chi tiết về bối cảnh, ánh sáng, màu sắc cần có trong ảnh.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mainSubject: { type: Type.STRING, description: "Mô tả chi tiết chủ thể chính." },
            style: { type: Type.STRING, description: `Một phong cách từ danh sách: ${IMAGE_STYLE_OPTIONS.join(', ')}` },
            keyElements: { type: Type.STRING, description: "Các yếu tố quan trọng khác." },
          },
          required: ["mainSubject", "style", "keyElements"],
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
};

export const generateVideoContextSuggestions = async (initialIdea: string): Promise<VideoContextSuggestion> => {
    const ai = getAiClient();
    const prompt = `Bạn là một đạo diễn. Dựa vào ý tưởng video ban đầu sau đây, hãy phân tích và điền thông tin chi tiết để chuẩn bị cho việc xây dựng kịch bản.
  Ý tưởng: "${initialIdea}"

  Hãy trả về một đối tượng JSON với cấu trúc sau:
  - mainTheme: Mô tả chủ đề chính của video một cách súc tích.
  - mainScenes: Liệt kê các cảnh hoặc khoảnh khắc chính cần có trong video.
  - atmosphere: Mô tả không khí, cảm xúc chủ đạo của video (ví dụ: vui vẻ, thư giãn, kịch tính, điện ảnh).
  - targetAudience: Mô tả đối tượng khán giả mà video này hướng tới.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mainTheme: { type: Type.STRING, description: "Chủ đề chính của video." },
            mainScenes: { type: Type.STRING, description: "Các cảnh hoặc khoảnh khắc chính." },
            atmosphere: { type: Type.STRING, description: "Không khí, cảm xúc của video." },
            targetAudience: { type: Type.STRING, description: "Đối tượng khán giả mục tiêu." },
          },
          required: ["mainTheme", "mainScenes", "atmosphere", "targetAudience"],
        },
      },
    });

    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
};

export const generateContentPrompt = async (formData: ContentFormData): Promise<string[]> => {
  const ai = getAiClient();
  const prompt = `${BRAND_PERSONA_PROMPT}

Dựa trên các thông tin sau, hãy tạo 3 prompt marketing khác nhau. Mỗi prompt là một hướng tiếp cận riêng biệt (ví dụ: một tập trung vào lợi ích, một vào cảm xúc, một kể chuyện).
- Định dạng: ${formData.format}
- Mô tả sản phẩm/dịch vụ: ${formData.productDescription}
- Khách hàng mục tiêu: ${formData.targetAudience}
- Điểm bán hàng chính: ${formData.sellingPoints}
- Văn phong: ${formData.toneOfVoice}
- Định dạng bài viết: ${formData.postFormat}

Hãy trả về một mảng JSON chứa đúng 3 chuỗi prompt. Mỗi prompt phải hoàn chỉnh, bắt đầu bằng "Viết một ${formData.postFormat}..." và kết hợp tất cả các yếu tố một cách tự nhiên và sáng tạo theo hướng tiếp cận đã chọn.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: "application/json", responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } } }
  });
  const jsonText = response.text.trim();
  return JSON.parse(jsonText);
};

export const generateMarketingContent = async (prompt: string): Promise<string> => {
  const ai = getAiClient();
  const response = await ai.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt });
  return response.text;
};

export const generateImagePrompt = async (formData: ImageFormData): Promise<string[]> => {
    const ai = getAiClient();
    const prompt = `${BRAND_PERSONA_PROMPT}

Dựa trên các thông tin sau, hãy tạo 3 prompt chi tiết bằng tiếng Anh để tạo ra các hình ảnh quảng cáo ấn tượng, mỗi prompt theo một góc nhìn sáng tạo khác nhau (ví dụ: góc rộng điện ảnh, cận cảnh cảm xúc, hành động).
- Chủ thể chính: ${formData.mainSubject}
- Phong cách: ${formData.style}
- Các yếu tố quan trọng khác: ${formData.keyElements}

Lưu ý CỰC KỲ QUAN TRỌNG: Mọi nhân vật được mô tả trong prompt phải là người Việt Nam (Vietnamese people). Phong cách hình ảnh phải mang đậm chất điện ảnh Việt Nam, chân thực và gần gũi.

Hãy trả về một mảng JSON chứa đúng 3 chuỗi prompt. Mỗi prompt phải cực kỳ chi tiết, mô tả rõ ràng về ánh sáng, bố cục, màu sắc, cảm xúc và góc máy để AI tạo hình ảnh chính xác.`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { responseMimeType: "application/json", responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } } }
    });
    const jsonText = response.text.trim();
    return JSON.parse(jsonText);
};

export const generateImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    const ai = getAiClient();
    const enhancedPrompt = `${prompt}, featuring Vietnamese people, realistic vietnamese cinematic style.`
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: enhancedPrompt,
        config: {
          numberOfImages: 1,
          outputMimeType: 'image/jpeg',
          aspectRatio: aspectRatio as any,
        },
    });

    const base64ImageBytes = response.generatedImages[0].image.imageBytes;
    return `data:image/jpeg;base64,${base64ImageBytes}`;
};

export const editImage = async (prompt: string, imageBase64: string): Promise<string> => {
    const ai = getAiClient();
    const [header, base64Data] = imageBase64.split(',');
    if (!header || !base64Data) throw new Error("Invalid image data URL format");
    const mimeTypeMatch = header.match(/:(.*?);/);
    const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/jpeg';

    const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [
            { inlineData: { data: base64Data, mimeType: mimeType } },
            { text: `Edit this image. Important: The characters must remain Vietnamese people. Edit request: ${prompt}` },
        ]},
        config: { responseModalities: [Modality.IMAGE] },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Image editing failed to produce an image.");
};

export const generateVideoScenes = async (formData: VideoFormData): Promise<VideoSceneConcept[]> => {
    const ai = getAiClient();
    const textPrompt = `${BRAND_PERSONA_PROMPT}

Với vai trò là một đạo diễn của ABTRIP TRAVEL, dựa trên ý tưởng video sau đây, hãy xây dựng 3 concept video hoàn chỉnh, mỗi concept có một hướng tiếp cận khác nhau.
- Chủ đề chính: ${formData.mainTheme}
- Các cảnh/khoảnh khắc chính: ${formData.mainScenes}
- Không khí/Cảm xúc: ${formData.atmosphere}
- Đối tượng khán giả: ${formData.targetAudience}

Lưu ý CỰC KỲ QUAN TRỌNG: Mọi nhân vật được mô tả trong các cảnh phải là người Việt Nam. Bối cảnh và phong cách video phải mang đậm chất điện ảnh Việt Nam, chân thực và gần gũi.

Mỗi concept phải bao gồm:
1.  \`title\`: Tên của hướng tiếp cận (ví dụ: "Hành trình khám phá", "Khoảnh khắc gia đình", "Sang trọng và thư giãn").
2.  \`description\`: Mô tả ngắn gọn về concept đó.
3.  \`scenes\`: Một mảng chứa đúng 5 cảnh (scene) ngắn gọn, súc tích cho concept đó, mỗi cảnh có 'id' và 'description'.

Hãy trả về một mảng JSON chứa đúng 3 đối tượng concept này.`;

    const textResponse = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: textPrompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        scenes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: { type: Type.INTEGER }, description: { type: Type.STRING } }, required: ["id", "description"] } }
                    }, required: ["title", "description", "scenes"],
                },
            },
        },
    });

    const conceptsWithoutPreviews: Omit<VideoSceneConcept, 'previewImageUrl'>[] = JSON.parse(textResponse.text.trim());

    const imageGenerationPromises = conceptsWithoutPreviews.map(concept => {
        const imagePrompt = `Cinematic, photorealistic still image representing a travel video concept for ABTRIP TRAVEL. 
        Concept Title: "${concept.title}". Concept Description: "${concept.description}". The image must feature Vietnamese people and have a modern Vietnamese cinematic feel, high quality, 16:9 aspect ratio.`;
        return ai.models.generateImages({
            model: 'imagen-4.0-generate-001', prompt: imagePrompt, config: { numberOfImages: 1, outputMimeType: 'image/jpeg', aspectRatio: '16:9' },
        });
    });

    const imageResults = await Promise.all(imageGenerationPromises);

    const finalConcepts: VideoSceneConcept[] = conceptsWithoutPreviews.map((concept, index) => ({
        ...concept,
        previewImageUrl: `data:image/jpeg;base64,${imageResults[index].generatedImages[0].image.imageBytes}`
    }));

    return finalConcepts;
};

export const generateVideo = async (
  prompt: string,
  setLoadingMessage: (message: string) => void,
  onApiKeyError: () => void,
  image?: { imageBytes: string; mimeType: string; }
): Promise<string | null> => {
    setLoadingMessage("Đang khởi tạo trình tạo video...");
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const enhancedPrompt = `${prompt}. Important: All characters must be Vietnamese people. The style should be realistic, authentic, and have a Vietnamese cinematic feel.`;
    const aspectRatio = image ? '9:16' : '16:9'; // Assume portrait for image-to-video

    try {
        let operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            prompt: enhancedPrompt,
            ...(image && { image: { imageBytes: image.imageBytes, mimeType: image.mimeType } }),
            config: { numberOfVideos: 1, resolution: '720p', aspectRatio: aspectRatio }
        });

        setLoadingMessage("AI đang lên ý tưởng... (Có thể mất vài phút)");
        const loadingMessages = ["Đang dựng cảnh quay...", "Thêm hiệu ứng...", "Tinh chỉnh màu sắc...", "Kết xuất video..."];
        let checks = 0;

        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 10000));
            operation = await ai.operations.getVideosOperation({ operation: operation });
            setLoadingMessage(loadingMessages[checks % loadingMessages.length]);
            checks++;
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (downloadLink) {
            setLoadingMessage("Đang tải video của bạn...");
            const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
            const videoBlob = await videoResponse.blob();
            return URL.createObjectURL(videoBlob);
        }
        return null;
    } catch (error: any) {
        if (error.message.includes("Requested entity was not found.")) { onApiKeyError(); return null; }
        console.error("Video generation failed:", error);
        throw error;
    }
};

export const generateSpeech = async (text: string): Promise<string | null> => {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? null;
};


export const analyzeVideoFrame = async (history: ChatMessage[]): Promise<string> => {
    const ai = getAiClient();
    
    const contents = history.map(msg => {
        const parts: ({ text: string } | { inlineData: { mimeType: string; data: string; } })[] = [{ text: msg.text }];
        if (msg.role === 'user' && msg.image) {
             const [header, base64Data] = msg.image.split(',');
             const mimeTypeMatch = header.match(/:(.*?);/);
             const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/jpeg';
             parts.unshift({ inlineData: { mimeType, data: base64Data } });
        }
        return { role: msg.role, parts: parts };
    });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: contents,
        config: { systemInstruction: BRAND_PERSONA_PROMPT },
    });

    return response.text;
};

// --- Daily Campaign ---

export const generateContentCalendar = async (monthlyTheme: string, platforms: string[]): Promise<ContentCalendarDay[]> => {
  const ai = getAiClient();
  const prompt = `${BRAND_PERSONA_PROMPT}

Với vai trò là một chiến lược gia nội dung, hãy xây dựng một lịch trình nội dung chi tiết cho 7 ngày dựa trên chủ đề tháng và các nền tảng sau:
- Chủ đề tháng: "${monthlyTheme}"
- Nền tảng: ${platforms.join(', ')}

Mục tiêu là tạo ra nội dung hấp dẫn, đa dạng. AI phải điều chỉnh ý tưởng sao cho phù hợp với từng nền tảng đã chọn (ví dụ: TikTok cần ý tưởng video ngắn, trending; Blog cần chủ đề bài viết sâu sắc; Facebook/Instagram cần nội dung visual, tương tác).

Mỗi ngày phải bao gồm:
1. \`id\`: Một id duy nhất cho ngày đó (sử dụng timestamp hoặc số ngẫu nhiên).
2. \`day\`: Số thứ tự của ngày (từ 1 đến 7).
3. \`post_topic\`: Một chủ đề bài viết cụ thể, hấp dẫn, phù hợp với nền tảng.
4. \`video_idea\`: Một ý tưởng video ngắn gọn, súc tích, phù hợp với nền tảng.
5. \`image_idea\`: Một ý tưởng tổng quan cho 4 hình ảnh minh họa, mô tả concept visual.

Hãy trả về một mảng JSON chứa đúng 7 đối tượng, mỗi đối tượng đại diện cho một ngày.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-pro',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.NUMBER },
            day: { type: Type.INTEGER },
            post_topic: { type: Type.STRING },
            video_idea: { type: Type.STRING },
            image_idea: { type: Type.STRING },
          },
          required: ['id', 'day', 'post_topic', 'video_idea', 'image_idea'],
        },
      },
    },
  });
  const jsonText = response.text.trim();
  // Add unique IDs if the model fails to do so
  return JSON.parse(jsonText).map((day: any, index: number) => ({ ...day, id: Date.now() + index }));
};

export const generateArticleForCampaign = async (topic: string, platforms: string[]): Promise<string> => {
    const ai = getAiClient();
    const prompt = `${BRAND_PERSONA_PROMPT}\n\nViết một bài đăng hoàn chỉnh cho các nền tảng (${platforms.join(', ')}) dựa trên chủ đề sau: "${topic}". Bài viết cần có tiêu đề hấp dẫn (nếu phù hợp), nội dung lôi cuốn, văn phong phù hợp với nền tảng và lời kêu gọi hành động rõ ràng.`;
    return generateMarketingContent(prompt);
};

export const generateIllustrativeImages = async (imageIdea: string): Promise<string[]> => {
    const ai = getAiClient();
    const promptGenPrompt = `Dựa trên ý tưởng hình ảnh tổng quan sau đây, hãy tạo ra 4 prompt hình ảnh chi tiết bằng tiếng Anh để tạo hình ảnh minh họa.
    
    Ý tưởng hình ảnh: "${imageIdea}"

    Yêu cầu cho mỗi prompt:
    - Phong cách: Photorealistic, cinematic, chân thật, thực tế.
    - Nhân vật: Luôn là người Việt Nam (Vietnamese people).
    - Bối cảnh: Liên quan chặt chẽ đến ý tưởng đã cho.
    - Chất lượng: Mô tả chi tiết ánh sáng, góc máy, màu sắc để tạo ra ảnh chất lượng cao.

    Hãy trả về một mảng JSON chứa đúng 4 chuỗi prompt.`;

    const promptGenResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptGenPrompt,
        config: { responseMimeType: "application/json", responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } } }
    });

    const imagePrompts: string[] = JSON.parse(promptGenResponse.text.trim());
    if (imagePrompts.length > 4) {
        imagePrompts.length = 4;
    }


    const imagePromises = imagePrompts.map(prompt => generateImage(prompt, '16:9'));
    return Promise.all(imagePromises);
};

export const generateVideoPromptForCampaign = async (videoIdea: string): Promise<string> => {
    const ai = getAiClient();
    const prompt = `${BRAND_PERSONA_PROMPT}\n\nDựa trên ý tưởng video sau: "${videoIdea}", hãy viết một prompt tạo video cực kỳ chi tiết bằng tiếng Anh. Prompt phải mô tả rõ ràng cảnh quay đầu tiên, bao gồm góc máy, hành động của nhân vật (người Việt Nam), bối cảnh, ánh sáng, và không khí chung theo phong cách điện ảnh chân thực.`;
    return generateMarketingContent(prompt);
};
