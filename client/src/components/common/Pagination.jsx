import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from './Button';
import './Pagination.css';

export function Pagination({ page = 1, totalPages = 1, total = 0, onPageChange }) {
  if (totalPages <= 1 && total === 0) return null;

  return (
    <div className="pagination-bar">
      <span>
        Page <strong>{page}</strong> of <strong>{Math.max(1, totalPages)}</strong> ({total}{' '}
        total)
      </span>

      <div className="pagination-controls">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={15} />
          <span>Prev</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <span>Next</span>
          <ChevronRight size={15} />
        </Button>
      </div>
    </div>
  );
}

export default Pagination;
