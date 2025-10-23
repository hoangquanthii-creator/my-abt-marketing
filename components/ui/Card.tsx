
import React from 'react';

interface CardProps {
  step: number;
  title: string;
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ step, title, children, className }) => {
  return (
    <div className={`bg-white p-6 rounded-xl shadow-sm border border-slate-200 ${className}`}>
      <div className="flex items-center gap-3 mb-4">
        <div className="flex-shrink-0 bg-blue-500 text-white rounded-full h-8 w-8 flex items-center justify-center font-bold">
          {step}
        </div>
        <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
};

export default Card;
