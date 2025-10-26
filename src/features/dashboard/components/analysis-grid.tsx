'use client';

interface AnalysisGridProps {
  children: React.ReactNode;
}

export function AnalysisGrid({ children }: AnalysisGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {children}
    </div>
  );
}
