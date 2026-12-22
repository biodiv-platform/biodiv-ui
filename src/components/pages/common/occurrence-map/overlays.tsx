import { Box, Button, HStack, IconButton, Menu, Stack, Text } from "@chakra-ui/react";
import { MenuContent, MenuRadioItemGroup, MenuRoot, MenuTrigger } from "@components/ui/menu";
import { useState } from "react";
import { LuCheck, LuChevronDown, LuChevronUp, LuLayers } from "react-icons/lu";

import {
  DENSITY_BREAKS,
  DENSITY_PALETTE,
  GROUP_AREA_COLOR,
  OCCURRENCE_SOURCES,
  OccurrenceSource,
  OUTSIDE_AREA_COLOR,
  OUTSIDE_AREA_OPACITY
} from "./constants";
import { OccurrenceTotals } from "./use-occurrence-grid";

const PANEL_PROPS = {
  position: "absolute",
  zIndex: 1,
  bg: "white",
  borderRadius: "md",
  boxShadow: "md"
} as const;

interface OccurrenceSourceMenuProps {
  value: OccurrenceSource;
  onChange: (value: OccurrenceSource) => void;
  /** the sources to pick from; all of them by default */
  sources?: typeof OCCURRENCE_SOURCES;
  /** distance from the map's top and left edges, to make room for other map buttons */
  top?: string | number;
  left?: string | number;
}

/** "Source: All / IBP / GBIF" dropdown at the top-left of an occurrence map */
export function OccurrenceSourceMenu({
  value,
  onChange,
  sources = OCCURRENCE_SOURCES,
  top = 2,
  left = 2
}: OccurrenceSourceMenuProps) {
  const selected = sources.find((s) => s.value === value);

  return (
    <Box position="absolute" top={top} left={left} zIndex={1} data-capture-ignore="true">
      <MenuRoot positioning={{ placement: "bottom-start" }}>
        <MenuTrigger asChild>
          <Button size="xs" variant="outline" bg="white" boxShadow="sm">
            <LuLayers />
            Source: {selected?.label}
            <LuChevronDown />
          </Button>
        </MenuTrigger>
        <MenuContent minW="140px">
          <MenuRadioItemGroup
            value={value}
            onValueChange={(e) => onChange(e.value as OccurrenceSource)}
          >
            {sources.map(({ value, label, color }) => (
              <Menu.RadioItem key={value} value={value}>
                <Box boxSize={2} borderRadius="full" bg={color} />
                <Menu.ItemText flex={1}>{label}</Menu.ItemText>
                <Menu.ItemIndicator>
                  <LuCheck />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </MenuRadioItemGroup>
        </MenuContent>
      </MenuRoot>
    </Box>
  );
}

/**
 * Records in the current view: total, then per source when there is more than one.
 * Starts collapsed to a small button showing the total, so it does not cover the map
 */
export function OccurrenceTotalsPanel({
  totals,
  top = 2,
  right = 2
}: {
  totals?: OccurrenceTotals;
  /** distance from the map's top and right edges, to make room for other map buttons */
  top?: string | number;
  right?: string | number;
}) {
  const [isOpen, setIsOpen] = useState(false);

  if (!totals) return null;

  if (!isOpen) {
    return (
      <Box position="absolute" top={top} right={right} zIndex={1}>
        <Button
          size="xs"
          variant="outline"
          bg="white"
          boxShadow="sm"
          aria-expanded={false}
          onClick={() => setIsOpen(true)}
        >
          <Text as="span" fontWeight="bold">
            {totals.count.toLocaleString()}
          </Text>
          in view
          <LuChevronDown />
        </Button>
      </Box>
    );
  }

  const sources = OCCURRENCE_SOURCES.filter(
    ({ value }) => value !== "all" && totals[value] !== undefined
  );

  return (
    <Box {...PANEL_PROPS} top={top} right={right} px={3} py={2}>
      <HStack gap={2} justify="space-between">
        <Text fontSize="sm" color="gray.600">
          <Text as="span" fontSize="lg" fontWeight="bold" color="gray.800">
            {totals.count.toLocaleString()}
          </Text>{" "}
          observations in view
        </Text>
        <IconButton
          size="2xs"
          variant="ghost"
          aria-label="Collapse"
          aria-expanded={true}
          onClick={() => setIsOpen(false)}
        >
          <LuChevronUp />
        </IconButton>
      </HStack>
      {sources.length > 1 && (
        <HStack gap={4} mt={1} pt={1} borderTopWidth="1px" borderColor="gray.100">
          {sources.map(({ value, label, color }) => (
            <Stack key={value} gap={0}>
              <HStack gap={1}>
                <Box boxSize={2} borderRadius="full" bg={color} />
                <Text fontSize="xs" color="gray.600">
                  {label}
                </Text>
              </HStack>
              <Text fontSize="sm" fontWeight="semibold">
                {totals[value]!.toLocaleString()}
              </Text>
            </Stack>
          ))}
        </HStack>
      )}
    </Box>
  );
}

/** 1000 -> "1k" */
const formatCount = (count: number) => (count >= 1000 ? `${count / 1000}k` : `${count}`);

/** Tick under each colour boundary: 1, then the highest count of each step but the last */
const DENSITY_TICKS = ["1", ...DENSITY_BREAKS.map((start) => formatCount(start - 1))];

/**
 * Density legend at the bottom-left of an occurrence map: one
 * segmented colour bar, each colour running between the ticks under it (the last is 5k+)
 *
 * @param withArea also keys for the user group's area drawn on the map and the dimmed map
 * outside it
 */
export function DensityLegend({ withArea = false }: { withArea?: boolean }) {
  const segment = 100 / DENSITY_PALETTE.length;

  return (
    <Box {...PANEL_PROPS} bottom={2} left={2} px={2.5} py={1.5}>
      <Text fontSize="2xs" fontWeight="semibold" color="gray.700" mb={1}>
        Observations per cell
      </Text>
      <Box w={{ base: "150px", md: "168px" }}>
        <HStack gap={0} h="8px" borderRadius="sm" overflow="hidden">
          {DENSITY_PALETTE.map((color) => (
            <Box key={color} flex={1} h="full" bg={color} />
          ))}
        </HStack>
        <Box position="relative" h="12px" mt={0.5}>
          {DENSITY_TICKS.map((tick, index) => (
            <Text
              key={tick}
              position="absolute"
              left={`${index * segment}%`}
              transform={index ? "translateX(-50%)" : undefined}
              fontSize="2xs"
              lineHeight="12px"
              color="gray.600"
            >
              {tick}
            </Text>
          ))}
        </Box>
        {withArea && (
          <HStack gap={1.5} mt={1}>
            <Box
              h="10px"
              w="18px"
              flexShrink={0}
              borderWidth="2px"
              borderColor={GROUP_AREA_COLOR}
            />
            <Text fontSize="2xs" lineHeight="12px" color="gray.600">
              Group&apos;s area
            </Text>
          </HStack>
        )}
        {withArea && (
          <HStack gap={1.5} mt={1}>
            {/* a density colour under the mask, as cells outside the area look */}
            <Box
              position="relative"
              h="10px"
              w="18px"
              flexShrink={0}
              borderRadius="sm"
              overflow="hidden"
              bg={DENSITY_PALETTE[3]}
            >
              <Box
                position="absolute"
                inset={0}
                bg={OUTSIDE_AREA_COLOR}
                opacity={OUTSIDE_AREA_OPACITY}
              />
            </Box>
            <Text fontSize="2xs" lineHeight="12px" color="gray.600">
              Outside the group&apos;s area
            </Text>
          </HStack>
        )}
      </Box>
    </Box>
  );
}
