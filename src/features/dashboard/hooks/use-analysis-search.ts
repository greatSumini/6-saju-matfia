'use client';

import { useState } from 'react';
import { useDebounce } from 'react-use';

export function useAnalysisSearch() {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useDebounce(
    () => {
      setDebouncedSearch(searchQuery);
    },
    500,
    [searchQuery],
  );

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedSearch('');
  };

  return {
    searchQuery,
    setSearchQuery,
    debouncedSearch,
    clearSearch,
  };
}
