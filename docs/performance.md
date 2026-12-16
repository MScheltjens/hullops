# Performance: when to memoize

We don't use `useMemo`, `useCallback` or `React.memo` yet. This is a decision, not an oversight.

## Why not (now)

- **The data is small.** The order table shows 25 rows per page, an order has about ten facts, and a history is a few dozen entries. Recomputing that on a render costs less than `useMemo` spends comparing its dependencies.
- **`useCallback` needs a consumer.** A stable function only avoids work if the child that receives it is wrapped in `React.memo` (or uses it as a hook dependency). We have no memoized children, so it would add noise and nothing else.
- **Wrong memoization hides bugs.** A stale dependency array gives wrong output that is hard to find. Plain code can't go stale.
- TanStack Query already caches the data (`keepPreviousData`, query keys per filter), so most "expensive" work, the network, is already handled.

## When to add them (the reminder)

Add a memo hook as soon as one of these is true, and measure first with the React Profiler (or `console.time`) so the PR can say what got faster:

1. **An expensive calculation over many items**, for example grouping or sorting the weekly crew plan with many workers per vessel, or any loop over hundreds of rows. Use `useMemo`.
2. **A long list that re-renders on every keystroke or hover** (a search field above a big list). Wrap the row component in `React.memo` and give it stable props: `useCallback` for handlers, `useMemo` for objects and arrays.
3. **A value that must keep its identity**: a hook dependency (`useEffect`, `useQuery` options) or a context value. An object created in render changes every time and retriggers the effect or all consumers.

Places to look first when the app grows: the office crew plan, any table without paging, and the order list if `take` goes above 100.

## How

- `useMemo` and `useCallback` always come with a comment saying what they save, so the next reader can remove them when that no longer holds.
- Check whether the React Compiler is enabled before adding them: with it, manual memoization is mostly redundant.
