const MAX_PAGE_LIMIT = 100;
const DEFAULT_PAGE_LIMIT = 20;

/**
 * Parses safe pagination and sorting options from Express query parameters.
 */
const parsePagination = (query = {}, allowedSortFields = ['createdAt', 'updatedAt']) => {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, MAX_PAGE_LIMIT)
      : DEFAULT_PAGE_LIMIT;
  const skip = (page - 1) * limit;

  const requestedSortBy = query.sortBy || 'createdAt';
  const sortBy = allowedSortFields.includes(requestedSortBy) ? requestedSortBy : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  return {
    page,
    limit,
    skip,
    sort: { [sortBy]: sortOrder },
  };
};

/**
 * Formats pagination metadata for list API responses.
 */
const buildPaginationMeta = ({ page, limit, total }) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

/**
 * Escapes special regular expression characters from user search strings.
 */
const escapeRegex = (text = '') => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  parsePagination,
  buildPaginationMeta,
  escapeRegex,
};

