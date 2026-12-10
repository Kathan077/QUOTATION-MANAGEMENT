import { useCallback, useState } from 'react';
import { DEFAULT_PAGE_LIMIT } from '../config/constants';

export function usePagination(initialLimit = DEFAULT_PAGE_LIMIT) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);
  const [total, setTotal] = useState(0);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const resetPage = useCallback(() => setPage(1), []);

  return {
    page,
    limit,
    total,
    totalPages,
    setPage,
    setLimit,
    setTotal,
    resetPage,
  };
}
