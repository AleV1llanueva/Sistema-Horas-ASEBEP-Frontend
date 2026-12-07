export function extraerTokenDeEnlace(texto) {
  const valor = String(texto ?? '').trim()

  if (!valor) {
    return null
  }

  try {
    const url = new URL(valor)
    const token = url.searchParams.get('token')
    return token ? token.trim() : null
  } catch {
    return null
  }
}
