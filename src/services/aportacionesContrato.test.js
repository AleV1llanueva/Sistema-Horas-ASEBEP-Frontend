/*
 * Validaciones del formulario unificado de comprobante:
 * PDF o imagen, obligatorio, límite de 10 MB, y referencia opcional.
 */
import { describe, expect, it } from 'vitest'

process.env.VITE_API_BASE_URL = 'http://backend:8000'

const { validarComprobante } = await import('./estudianteAportacionesService.js')

function archivo(nombre, tipo, size = 100) {
  return { name: nombre, type: tipo, size }
}

describe('validarComprobante (formato único PDF o imagen)', () => {
  it('acepta un PDF', () => {
    expect(validarComprobante(archivo('recibo.pdf', 'application/pdf')).tipo).toBe('pdf')
  })

  it('acepta una imagen JPG, PNG o WEBP', () => {
    for (const [nombre, tipo] of [
      ['foto.jpg', 'image/jpeg'],
      ['foto.png', 'image/png'],
      ['foto.webp', 'image/webp'],
    ]) {
      expect(validarComprobante(archivo(nombre, tipo)).tipo).toBe('imagen')
    }
  })

  it('rechaza un formato no permitido', () => {
    expect(() =>
      validarComprobante(archivo('nota.txt', 'text/plain')),
    ).toThrow(/PDF, JPG, PNG o WEBP/i)
  })

  it('rechaza archivos mayores a 10 MB', () => {
    expect(() =>
      validarComprobante(
        archivo('grande.pdf', 'application/pdf', 10 * 1024 * 1024 + 1),
      ),
    ).toThrow(/10 MB/i)
  })

  it('acepta exactamente 10 MB', () => {
    expect(
      validarComprobante(
        archivo('limite.pdf', 'application/pdf', 10 * 1024 * 1024),
      ).tipo,
    ).toBe('pdf')
  })
})
