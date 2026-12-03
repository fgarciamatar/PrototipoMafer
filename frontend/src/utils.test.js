import { describe, it, expect } from 'vitest';
import { finalPrice, money, quoteAndreani, ORDER_STATUS } from './utils.js';

describe('finalPrice', () => {
  it('devuelve el precio de lista si no hay descuento', () => {
    expect(finalPrice({ price: 143499 })).toBe(143499);
    expect(finalPrice({ price: 143499, discount: 0 })).toBe(143499);
  });

  it('aplica el descuento y redondea a centavos', () => {
    expect(finalPrice({ price: 1000, discount: 15 })).toBe(850);
    expect(finalPrice({ price: 99.99, discount: 33 })).toBe(66.99);
  });
});

describe('money', () => {
  it('formatea en pesos argentinos', () => {
    const text = money(143499).replace(/\s/g, ' ');
    expect(text).toContain('143.499,00');
    expect(text).toContain('$');
  });
});

describe('quoteAndreani (simulado)', () => {
  it('rechaza códigos postales inválidos', () => {
    expect(quoteAndreani('', 1)).toBeNull();
    expect(quoteAndreani('123', 1)).toBeNull();
    expect(quoteAndreani('abcd', 1)).toBeNull();
  });

  it('cotiza más barato a sucursal que a domicilio', () => {
    const q = quoteAndreani('4146', 5);
    expect(q.branch.cost).toBeLessThan(q.home.cost);
  });

  it('cobra más cuanto más pesa el envío', () => {
    expect(quoteAndreani('1405', 20).home.cost).toBeGreaterThan(quoteAndreani('1405', 1).home.cost);
  });

  it('es más barato dentro de Tucumán que en el resto del país', () => {
    expect(quoteAndreani('4000', 3).home.cost).toBeLessThan(quoteAndreani('1405', 3).home.cost);
  });
});

describe('ORDER_STATUS', () => {
  it('tiene etiqueta para cada estado del pedido', () => {
    for (const key of ['pendiente', 'pagado', 'preparando', 'enviado', 'listo', 'entregado', 'cancelado']) {
      expect(ORDER_STATUS[key].label).toBeTruthy();
    }
  });
});
