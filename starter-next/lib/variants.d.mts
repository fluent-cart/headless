import type { Product } from '@fluent-cart/storefront';
type Choices = Record<string, string>;
export function resolveVariant(product: Product, choices: Choices): Product['variants'][number] | null;
export function choicesOf(product: Product, variantId: number | null): Choices;
export function available(product: Product, choices: Choices, optionSlug: string, valueSlug: string): boolean;
export function choose(product: Product, choices: Choices, optionSlug: string, valueSlug: string): Choices;
