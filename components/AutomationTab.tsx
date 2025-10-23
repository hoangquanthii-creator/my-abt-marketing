
import React, { useState } from 'react';
import Button from './ui/Button';
import Toggle from './ui/Toggle';
import { AutomationRule, AutomationTrigger, AutomationAction } from '../types';

const initialRules: AutomationRule[] = [
    {
        id: 1,
        name: 'Tự động gửi email chào mừng khách tiềm năng',
        trigger: AutomationTrigger.NewLead,
        triggerDescription: 'Khách hàng tiềm năng mới',
        action: AutomationAction.SendEmail,
        actionPrompt: 'Viết một email chào mừng nồng nhiệt cho một khách hàng tiềm năng mới của ABTRIP TRAVEL, giới thiệu ngắn gọn về các tour du lịch độc đáo và mời họ khám phá website.',
        actionDescription: 'Gửi mẫu: Email Chào mừng Khách hàng mới',
        isActive: true,
    },
    {
        id: 2,
        name: 'Tự động gửi Zalo chúc mừng sinh nhật',
        trigger: AutomationTrigger.Birthday,
        triggerDescription: 'Đến sinh nhật khách hàng',
        action: AutomationAction.SendZalo,
        actionPrompt: 'Viết một tin nhắn Zalo ngắn gọn, thân thiện chúc mừng sinh nhật khách hàng của ABTRIP TRAVEL, kèm theo một mã giảm giá 10% cho lần đặt tour tiếp theo như một món quà nhỏ.',
        actionDescription: 'Gửi mẫu: Zalo Chúc mừng Sinh nhật',
        isActive: true,
    },
    {
        id: 3,
        name: 'Tự động nhắc nhở gia hạn hợp đồng',
        trigger: AutomationTrigger.ContractRenewal,
        triggerDescription: 'Hợp đồng sắp hết hạn (30 ngày)',
        action: AutomationAction.SendEmail,
        actionPrompt: 'Viết một email chuyên nghiệp nhưng thân thiện để nhắc nhở đối tác/khách hàng doanh nghiệp của ABTRIP TRAVEL rằng hợp đồng của họ sẽ hết hạn trong 30 ngày. Tóm tắt những lợi ích đã đạt được và đề xuất các lựa chọn gia hạn.',
        actionDescription: 'Gửi mẫu: Email Nhắc gia hạn Hợp đồng',
        isActive: false,
    },
    {
        id: 4,
        name: 'Tự động tạo task cho khách tiềm năng mới',
        trigger: AutomationTrigger.NewLead,
        triggerDescription: 'Khách hàng tiềm năng mới',
        action: AutomationAction.CreateTask,
        actionPrompt: 'Tạo một nhiệm vụ cho nhân viên kinh doanh với nội dung: "Gọi điện tư vấn và tìm hiểu nhu cầu của khách hàng tiềm năng mới [Tên khách hàng]".',
        actionDescription: 'Tạo nhiệm vụ: Gọi điện tư vấn khách tiềm năng mới',
        isActive: true,
    }
];


const AutomationTab: React.FC = () => {
    const [rules, setRules] = useState<AutomationRule[]>(initialRules);

    const handleToggle = (id: number) => {
        setRules(prevRules =>
            prevRules.map(rule =>
                rule.id === id ? { ...rule, isActive: !rule.isActive } : rule
            )
        );
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Tự động hoá</h2>
                    <p className="text-slate-500 mt-1">Thiết lập quy trình chăm sóc khách hàng tự động để tiết kiệm thời gian.</p>
                </div>
                <Button icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>}>
                    Thêm quy tắc
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {rules.map(rule => (
                    <div key={rule.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between">
                        <div>
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-lg font-semibold text-slate-800 pr-4">{rule.name}</h3>
                                <Toggle checked={rule.isActive} onChange={() => handleToggle(rule.id)} />
                            </div>
                            <div className="space-y-2 text-sm">
                                <p><span className="font-medium text-slate-500 w-12 inline-block">KHI</span> {rule.triggerDescription}</p>
                                <p><span className="font-medium text-slate-500 w-12 inline-block">THÌ</span> <a href="#" className="text-blue-600 hover:underline">{rule.actionDescription}</a></p>
                            </div>
                        </div>
                        <div className="text-right mt-6 text-xs font-medium">
                            <a href="#" className="text-slate-500 hover:text-slate-700 transition-colors">CHỈNH SỬA</a>
                            <span className="mx-2 text-slate-300">|</span>
                            <a href="#" className="text-red-500 hover:text-red-700 transition-colors">XOÁ</a>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default AutomationTab;
