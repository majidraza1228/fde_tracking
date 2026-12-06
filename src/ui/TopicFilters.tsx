import {
  CATEGORIES,
  CategoryFilterSchema,
  STATUSES,
  StatusFilterSchema,
} from "../topics/schema";
import { DEFAULT_FILTER, type TopicFilter } from "../topics/store";

export interface TopicFiltersProps {
  filter: TopicFilter;
  onChange: (f: TopicFilter) => void;
  shown: number;
  total: number;
}

export function TopicFilters({ filter, onChange, shown, total }: TopicFiltersProps) {
  return (
    <div className="filters">
      <div className="filter-controls">
        <label>
          Filter by category
          <select
            value={filter.category}
            onChange={(e) => {
              onChange({ ...filter, category: CategoryFilterSchema.parse(e.target.value) });
            }}
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          Filter by status
          <select
            value={filter.status}
            onChange={(e) => {
              onChange({ ...filter, status: StatusFilterSchema.parse(e.target.value) });
            }}
          >
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Search topics
          <input
            type="search"
            value={filter.query}
            onChange={(e) => {
              onChange({ ...filter, query: e.target.value });
            }}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            onChange(DEFAULT_FILTER);
          }}
        >
          Clear filters
        </button>
      </div>
      <p className="filter-count">
        Showing {shown} of {total} topics
      </p>
    </div>
  );
}
