import { createContext, useContext, useState, useMemo } from 'react';

export const DATE_RANGE_OPTIONS = [
  { value: 'Last 7 days', apiValue: '7d', days: 7, label: 'Last 7 days' },
  { value: 'Last 30 days', apiValue: '30d', days: 30, label: 'Last 30 days' },
  { value: 'Last 90 days', apiValue: '90d', days: 90, label: 'Last 90 days' },
  { value: 'This year', apiValue: 'year', days: 'year', label: 'This year' },
];

const FilterContext = createContext(null);

export function FilterProvider({ children }) {
  const [dateRange, setDateRange] = useState('Last 30 days');

  const value = useMemo(() => {
    const option =
      DATE_RANGE_OPTIONS.find(
        (o) => o.value === dateRange || o.apiValue === dateRange,
      ) || DATE_RANGE_OPTIONS[1];

    return {
      dateRange: option.value,
      setDateRange,
      dateRangeOption: option,
      dateRangeParam: option.apiValue,
      daysParam: option.days,
      dateRangeOptions: DATE_RANGE_OPTIONS,
    };
  }, [dateRange]);

  return (
    <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
  );
}

export function useGlobalFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error('useGlobalFilters must be used within FilterProvider');
  }
  return ctx;
}
