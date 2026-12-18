"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

import { cn } from "@/lib/utils";

function Slider({
  className,
  "aria-label": ariaLabel,
  ...props
}: SliderPrimitive.Root.Props & { "aria-label"?: string }) {
  const current = props.value ?? props.defaultValue;
  const thumbValues = Array.isArray(current) ? current : null;
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn(
        "relative flex w-full touch-none items-center select-none",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-5 w-full items-center">
        <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
          <SliderPrimitive.Indicator className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        {/* A range value renders one thumb per handle; a scalar keeps the single thumb. */}
        {thumbValues ? (
          thumbValues.map((_, index) => (
            <SliderPrimitive.Thumb
              key={index}
              index={index}
              aria-label={ariaLabel}
              data-slot="slider-thumb"
              className="block size-4 shrink-0 rounded-full border-2 border-primary bg-background shadow-sm ring-ring/50 transition-shadow focus-visible:ring-4 focus-visible:outline-hidden disabled:opacity-50"
            />
          ))
        ) : (
          <SliderPrimitive.Thumb
            aria-label={ariaLabel}
            data-slot="slider-thumb"
            className="block size-4 shrink-0 rounded-full border-2 border-primary bg-background shadow-sm ring-ring/50 transition-shadow focus-visible:ring-4 focus-visible:outline-hidden disabled:opacity-50"
          />
        )}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
