'use client';

import { useState, useMemo } from 'react';

interface UsePaginationOptions {
  total: number;
  pageSize?: number;
}

export function usePagination(options: UsePaginationOptions) {
  const { total, pageSize = 20 } = options;
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = useMemo(() => Math.ceil(total / pageSize), [total, pageSize]);

  const offset = useMemo(() => (currentPage - 1) * pageSize, [currentPage, pageSize]);

  const hasNext = currentPage < totalPages;
  const hasPrev = currentPage > 1;

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const goToNext = () => {
    if (hasNext) setCurrentPage(currentPage + 1);
  };

  const goToPrev = () => {
    if (hasPrev) setCurrentPage(currentPage - 1);
  };

  return {
    currentPage,
    totalPages,
    offset,
    hasNext,
    hasPrev,
    goToPage,
    goToNext,
    goToPrev,
  };
}
