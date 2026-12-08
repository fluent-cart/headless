'use client';
/**
 * Loads <fct-*> elements in the browser after the page renders, so they stay out of the server
 * render and each page loads only the ones it uses. The cart elements are in every layout.
 */
import { useEffect } from 'react';

const loaders = {
  cart: () => import('@fluent-cart/elements'),
  checkout: () => import('@fluent-cart/elements/checkout'),
  receipt: () => import('@fluent-cart/elements/receipt'),
  'sign-in': () => import('@fluent-cart/elements/sign-in'),
  account: () => import('@fluent-cart/elements/account'),
} as const;

export default function LoadElements({ names }: { names: (keyof typeof loaders)[] }) {
  useEffect(() => {
    for (const name of names) loaders[name]().catch(() => {});
  }, [names.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
