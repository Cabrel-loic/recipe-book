type PaginationProps = {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
  boundaryCount?: number;
};

type PageItem = number | string;

function getPageItems(
  currentPage: number,
  totalPages: number,
  siblingCount: number,
  boundaryCount: number,
): PageItem[] {
  if (totalPages <= siblingCount * 2 + boundaryCount * 2 + 3) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>();
  for (let page = 1; page <= boundaryCount; page += 1) pages.add(page);
  for (
    let page = Math.max(1, currentPage - siblingCount);
    page <= Math.min(totalPages, currentPage + siblingCount);
    page += 1
  ) {
    pages.add(page);
  }
  for (
    let page = Math.max(1, totalPages - boundaryCount + 1);
    page <= totalPages;
    page += 1
  ) {
    pages.add(page);
  }

  const sortedPages = [...pages].sort((a, b) => a - b);
  return sortedPages.flatMap((page, index) => {
    if (index === 0) return [page];
    const previous = sortedPages[index - 1];
    if (page - previous === 2) return [previous + 1, page];
    if (page - previous > 2) return [`ellipsis-${previous}`, page];
    return [page];
  });
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  siblingCount = 1,
  boundaryCount = 1,
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const items = getPageItems(
    currentPage,
    totalPages,
    siblingCount,
    boundaryCount,
  );

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="pagination-button"
        aria-label="Previous page"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        ‹
      </button>
      {items.map((item) =>
        typeof item === "number" ? (
          <button
            key={item}
            type="button"
            className={`pagination-button ${item === currentPage ? "pagination-current" : ""}`}
            aria-current={item === currentPage ? "page" : undefined}
            onClick={() => onPageChange(item)}
            disabled={item === currentPage}
          >
            {item}
          </button>
        ) : (
          <span key={item} className="pagination-ellipsis" aria-hidden="true">
            …
          </span>
        ),
      )}
      <button
        type="button"
        className="pagination-button"
        aria-label="Next page"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        ›
      </button>
    </nav>
  );
}
