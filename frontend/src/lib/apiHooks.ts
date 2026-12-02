import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { services } from '@/services';
import { ApiError } from '@/lib/api';
import type { ProductQuery } from '@/services/interfaces';

// Reusable TanStack Query hooks over the service layer. Pages may adopt these
// incrementally; the service interfaces remain the swap point for Phase 2.

export function useProducts(query: ProductQuery, enabled = true) {
  return useQuery({
    queryKey: ['products', query],
    queryFn: () => services.products.list(query),
    enabled,
    staleTime: 30_000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => services.products.getById(id!),
    enabled: Boolean(id),
  });
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => services.categories.list() });
}

export function useBrands() {
  return useQuery({ queryKey: ['brands'], queryFn: () => services.brands.list() });
}

export function useProductMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['categories'] });
    void qc.invalidateQueries({ queryKey: ['brands'] });
  };
  return {
    create: useMutation({
      mutationFn: (input: Parameters<typeof services.products.create>[0]) =>
        services.products.create(input),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        input,
      }: {
        id: string;
        input: Parameters<typeof services.products.update>[1];
      }) => services.products.update(id, input),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: string) => services.products.remove(id),
      onSuccess: invalidate,
    }),
  };
}
