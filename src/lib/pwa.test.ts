import { describe, expect, it } from 'vitest'

import { esIOS, estaInstalada } from './pwa'

describe('esIOS', () => {
  it('reconoce iPhone y iPad, también el iPad que se presenta como Mac', () => {
    expect(esIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true)
    expect(esIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
  })
  it('no confunde un Mac de escritorio ni Android', () => {
    expect(esIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
    expect(esIOS('Mozilla/5.0 (Linux; Android 15)', 5)).toBe(false)
  })
})

describe('estaInstalada', () => {
  it('vale el modo standalone o la marca de Safari en iOS', () => {
    expect(estaInstalada(true, undefined)).toBe(true)
    expect(estaInstalada(false, true)).toBe(true)
    expect(estaInstalada(false, undefined)).toBe(false)
  })
})
