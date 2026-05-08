"use client";

import { NeuralCanvas, type NeuralVariant } from "./neural-canvas";

export function NeuralBackground({
  variant,
  className,
}: {
  variant: NeuralVariant;
  className?: string;
}) {
  return <NeuralCanvas variant={variant} className={className} />;
}
