import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Page } from '@/lib/types';

/** A cursor-paged API list as one growing array, with "Load More". */
export function usePaged<T>(key: QueryKey, path: string, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: key,
    enabled,
    // a new search keeps the last results on screen until the new ones arrive (no skeleton flash)
    placeholderData: keepPreviousData,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      api<Page<T>>(
        `${path}${path.includes('?') ? '&' : '?'}limit=20${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
        {
          signal,
        },
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
  return { ...query, items: query.data?.pages.flatMap((p) => p.items) ?? [] };
}

/** A write to the API that refreshes the given queries when it succeeds. */
export function useApiMutation<TBody, TResult = unknown>(
  method: string,
  path: string | ((body: TBody) => string),
  invalidate: QueryKey[] = [],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) =>
      api<TResult>(typeof path === 'function' ? path(body) : path, {
        method,
        body: method === 'DELETE' ? undefined : body,
      }),
    onSuccess: () =>
      Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
