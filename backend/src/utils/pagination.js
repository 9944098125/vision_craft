const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Normalizes page & limit parameters safely.
 */
export function parsePagination({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || DEFAULT_PAGE);
  const requestedLimit = Number.parseInt(limit, 10) || DEFAULT_LIMIT;
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, requestedLimit));
  const skip = (safePage - 1) * safeLimit;

  return {
    page: safePage,
    limit: safeLimit,
    skip,
  };
}

/**
 * Builds the standardized pagination payload metadata.
 */
export function buildPaginationResult({
  items = [],
  page = 1,
  limit = DEFAULT_LIMIT,
  totalItems = 0,
}) {
  const safeTotal = Math.max(0, Number(totalItems) || 0);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit);

  return {
    items,
    page,
    limit,
    totalItems: safeTotal,
    totalPages,
    hasNextPage: totalPages > 0 && page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}
