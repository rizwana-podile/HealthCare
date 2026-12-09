import { Request } from 'express';

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 1 | -1;
  search: string;
}

export function parsePagination(req: Request, defaultSortBy = 'createdAt'): ParsedPagination {
  const rawPage = Number(req.query.page || 1);
  const rawLimit = Number(req.query.limit || 20);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 100) : 20;
  const skip = (page - 1) * limit;
  const sortBy = typeof req.query.sortBy === 'string' && req.query.sortBy.trim() ? req.query.sortBy.trim() : defaultSortBy;
  const sortOrder: 1 | -1 = req.query.sortOrder === 'asc' ? 1 : -1;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  return { page, limit, skip, sortBy, sortOrder, search };
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
