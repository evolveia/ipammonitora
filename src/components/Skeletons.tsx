import React from 'react';

export const ModuleSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-hidden="true">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
        <div className="h-4 w-80 max-w-full rounded bg-[#DCE5DF]/70 dark:bg-[#1F3D2B]/70" />
      </div>
      <div className="h-10 w-36 rounded-xl bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5"
        >
          <div className="h-3.5 w-24 rounded bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
          <div className="mt-4 h-7 w-20 rounded bg-[#DCE5DF] dark:bg-[#1F3D2B]" />
          <div className="mt-3 h-3 w-28 rounded bg-[#DCE5DF]/70 dark:bg-[#1F3D2B]/70" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 h-80 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B]" />
      <div className="h-80 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B]" />
    </div>
  </div>
);
