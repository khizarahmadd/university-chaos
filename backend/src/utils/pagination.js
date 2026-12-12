// Reads ?page=&limit=&search= with safe defaults (limit is capped at 100).
function readPaging(query, defaultLimit = 10) {
  const page = Math.min(1e6, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, offset: (page - 1) * limit, search };
}

const pageInfo = ({ page, limit }, total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });

// Escapes % and _ so they are searched as normal characters.
const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

module.exports = { readPaging, pageInfo, likePattern };
