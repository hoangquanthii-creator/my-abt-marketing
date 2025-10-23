
import React, { useState } from 'react';
import { Tab } from './types';
import ContentTab from './components/ContentTab';
import ImageTab from './components/ImageTab';
import VideoTab from './components/VideoTab';
import AutomationTab from './components/AutomationTab';
import HomeTab from './components/HomeTab';
import LiveTab from './components/LiveTab';
import DailyCampaignTab from './components/DailyCampaignTab';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.Home);
  const [prefilledImagePrompt, setPrefilledImagePrompt] = useState<string | null>(null);

  const handleSuggestImage = (prompt: string) => {
    setPrefilledImagePrompt(prompt);
    setActiveTab(Tab.Image);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case Tab.Home:
        return <HomeTab onSuggestImage={handleSuggestImage} />;
      case Tab.Content:
        return <ContentTab />;
      case Tab.Image:
        return <ImageTab prefilledPrompt={prefilledImagePrompt} clearPrefilledPrompt={() => setPrefilledImagePrompt(null)} />;
      case Tab.Video:
        return <VideoTab />;
      case Tab.Automation:
        return <AutomationTab />;
       case Tab.Live:
        return <LiveTab />;
      case Tab.DailyCampaign:
        return <DailyCampaignTab />;
      default:
        return null;
    }
  };

  const TabButton: React.FC<{ tab: Tab; label: string; icon: React.ReactNode }> = ({ tab, label, icon }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
        activeTab === tab
          ? 'bg-blue-100 text-blue-600'
          : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Trợ lý Marketing</h1>
          <p className="text-slate-500 mt-1">Sử dụng Gemini để tạo nội dung và hình ảnh cho chiến dịch của bạn.</p>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 mb-6">
           <TabButton
            tab={Tab.Home}
            label="Trang chủ"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /></svg>}
          />
           <TabButton
            tab={Tab.DailyCampaign}
            label="Chiến dịch Hàng ngày"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" /></svg>}
          />
          <TabButton
            tab={Tab.Content}
            label="Soạn thảo Nội dung"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>}
          />
          <TabButton
            tab={Tab.Image}
            label="Thiết kế Hình ảnh"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" /></svg>}
          />
          <TabButton
            tab={Tab.Video}
            label="Thiết kế Video"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 001.553.832l3-2a1 1 0 000-1.664l-3-2z" /></svg>}
          />
           <TabButton
            tab={Tab.Automation}
            label="Tự động hoá"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 2a1 1 0 00-1 1v1.586l-1.707 1.707A1 1 0 003 8v6a1 1 0 001 1h2a1 1 0 001-1V8a1 1 0 00-.293-.707L5.414 5.586V3a1 1 0 00-1-1zm10 0a1 1 0 00-1 1v1.586l-1.707 1.707A1 1 0 0013 8v6a1 1 0 001 1h2a1 1 0 001-1V8a1 1 0 00-.293-.707L15.414 5.586V3a1 1 0 00-1-1zM9 11a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" /></svg>}
          />
          <TabButton
            tab={Tab.Live}
            label="Trợ lý Giọng nói"
            icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M7 4a3 3 0 016 0v6a3 3 0 11-6 0V4z" /><path d="M5.5 4.5a.5.5 0 01.5-.5h1a.5.5 0 01.5.5v6a.5.5 0 01-.5.5h-1a.5.5 0 01-.5-.5v-6zM12.5 4.5a.5.5 0 01.5-.5h1a.5.5 0 01.5.5v6a.5.5 0 01-.5.5h-1a.5.5 0 01-.5-.5v-6z" /><path d="M9 14a1 1 0 00-1 1v1a1 1 0 102 0v-1a1 1 0 00-1-1z" /></svg>}
          />
        </div>

        <main>
          {renderTabContent()}
        </main>
      </div>
    </div>
  );
};

export default App;