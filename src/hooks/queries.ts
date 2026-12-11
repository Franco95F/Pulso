import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dataSource } from '../data/instance'
import type { DailyUpdateInput } from '../domain/types'

/**
 * Hooks de datos con TanStack Query: manejan carga, errores y caché.
 * Los componentes nunca llaman a `dataSource` directamente.
 */

export const queryKeys = {
  team: ['team'] as const,
  sprints: ['sprints'] as const,
  workItems: ['workItems'] as const,
  dailyUpdates: (workItemId?: number) => ['dailyUpdates', workItemId ?? 'all'] as const,
}

export function useTeam() {
  return useQuery({ queryKey: queryKeys.team, queryFn: () => dataSource.getTeam() })
}

export function useSprints() {
  return useQuery({ queryKey: queryKeys.sprints, queryFn: () => dataSource.getSprints() })
}

/** El sprint en curso (o undefined mientras carga). */
export function useCurrentSprint() {
  const query = useSprints()
  return { ...query, data: query.data?.find((s) => s.timeFrame === 'current') }
}

export function useWorkItems() {
  return useQuery({ queryKey: queryKeys.workItems, queryFn: () => dataSource.getWorkItems() })
}

export function useDailyUpdates(workItemId?: number) {
  return useQuery({
    queryKey: queryKeys.dailyUpdates(workItemId),
    queryFn: () => dataSource.getDailyUpdates(workItemId),
  })
}

export function useSubmitDailyUpdate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ authorId, input }: { authorId: string; input: DailyUpdateInput }) =>
      dataSource.submitDailyUpdate(authorId, input),
    // Después de guardar se vuelven a pedir los ítems y los partes. Al devolver la
    // promesa, el botón sigue en "Guardando…" hasta que los datos nuevos llegan.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.workItems }),
        queryClient.invalidateQueries({ queryKey: ['dailyUpdates'] }),
      ]),
  })
}
