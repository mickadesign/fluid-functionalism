"use client";

import * as Base from "@/registry/base/autocomplete";
import * as Radix from "@/registry/radix/autocomplete";
import { flavored } from "@/components/flavored/flavored";

export const Autocomplete = flavored(
  Base.Autocomplete,
  Radix.Autocomplete as unknown as typeof Base.Autocomplete,
  "Flavored(Autocomplete)"
);
export const AutocompleteInput = flavored(
  Base.AutocompleteInput,
  Radix.AutocompleteInput,
  "Flavored(AutocompleteInput)"
);
export const AutocompleteContent = flavored(
  Base.AutocompleteContent,
  // Structurally identical public props; only the side/align unions differ
  // (Base UI accepts a few extra logical values).
  Radix.AutocompleteContent as unknown as typeof Base.AutocompleteContent,
  "Flavored(AutocompleteContent)"
);
export const AutocompleteList = flavored(
  Base.AutocompleteList,
  Radix.AutocompleteList,
  "Flavored(AutocompleteList)"
);
export const AutocompleteItem = flavored(
  Base.AutocompleteItem,
  Radix.AutocompleteItem,
  "Flavored(AutocompleteItem)"
);

// Primitive-free parts: one copy, shared by both flavors.
export {
  AutocompleteEmpty,
  AutocompleteStatus,
  AutocompleteMatch,
} from "@/registry/default/autocomplete-core";
export type {
  AutocompleteItemData,
  AutocompleteProps,
  AutocompleteInputProps,
  AutocompleteContentProps,
  AutocompleteListProps,
  AutocompleteItemProps,
  AutocompleteEmptyProps,
  AutocompleteStatusProps,
} from "@/registry/base/autocomplete";
