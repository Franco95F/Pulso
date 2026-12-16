/** Mensaje de error de carga con el motivo real, para no adivinar qué falló. */
export function LoadError({ errors }: { errors: (Error | null)[] }) {
  const error = errors.find((e): e is Error => e !== null)

  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p className="font-semibold">No se pudieron cargar los datos.</p>
      {error && <p className="mt-1 break-words">{error.message}</p>}
    </div>
  )
}
