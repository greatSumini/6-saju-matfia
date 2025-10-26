"use client";

import { useEffect } from "react";
import { AnalysisGrid } from "@/features/dashboard/components/analysis-grid";
import { AnalysisCard } from "@/features/dashboard/components/analysis-card";
import { SearchBar } from "@/features/dashboard/components/search-bar";
import { EmptyState } from "@/features/dashboard/components/empty-state";
import { PaginationControls } from "@/features/dashboard/components/pagination-controls";
import { useAnalyses } from "@/features/dashboard/hooks/use-analyses";
import { useAnalysisSearch } from "@/features/dashboard/hooks/use-analysis-search";
import { usePagination } from "@/features/dashboard/hooks/use-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type DashboardPageProps = {
  params: Promise<Record<string, never>>;
};

function AnalysisGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-40 w-full" />
      ))}
    </div>
  );
}

export default function DashboardPage({ params }: DashboardPageProps) {
  void params;

  const { searchQuery, setSearchQuery, debouncedSearch } = useAnalysisSearch();

  const {
    currentPage,
    offset,
    totalPages,
    goToPage,
    goToNext,
    goToPrev,
    hasNext,
    hasPrev,
  } = usePagination({
    total: 0,
  });

  const { data, isLoading, error, refetch } = useAnalyses({
    search: debouncedSearch,
    limit: 20,
    offset,
  });

  const paginationWithData = usePagination({ total: data?.total || 0 });

  useEffect(() => {
    if (data?.total !== undefined) {
      if (currentPage > paginationWithData.totalPages && paginationWithData.totalPages > 0) {
        paginationWithData.goToPage(1);
      }
    }
  }, [data?.total]);

  if (error) {
    return (
      <div className="container py-8">
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <p className="text-red-500">분석 목록을 불러오는 중 오류가 발생했습니다.</p>
          <Button onClick={() => refetch()}>다시 시도</Button>
        </div>
      </div>
    );
  }

  const isEmpty = !data || data.analyses.length === 0;

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">사주 분석 내역</h1>
        <p className="text-gray-600">과거에 수행한 사주 분석 결과를 확인하세요</p>
      </div>

      <SearchBar value={searchQuery} onChange={setSearchQuery} className="mb-6" />

      {isLoading ? (
        <AnalysisGridSkeleton />
      ) : isEmpty ? (
        <EmptyState />
      ) : (
        <>
          <AnalysisGrid>
            {data.analyses.map((analysis) => (
              <AnalysisCard key={analysis.id} analysis={analysis} />
            ))}
          </AnalysisGrid>

          {paginationWithData.totalPages > 1 && (
            <PaginationControls
              currentPage={paginationWithData.currentPage}
              totalPages={paginationWithData.totalPages}
              hasNext={paginationWithData.hasNext}
              hasPrev={paginationWithData.hasPrev}
              onPageChange={paginationWithData.goToPage}
              onNext={paginationWithData.goToNext}
              onPrev={paginationWithData.goToPrev}
              className="mt-8"
            />
          )}
        </>
      )}
    </div>
  );
}
