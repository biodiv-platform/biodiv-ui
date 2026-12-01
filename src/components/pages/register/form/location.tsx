import { Box, Button, Input, useDisclosure } from "@chakra-ui/react";
import { INVALID_COORDINATE } from "@static/constants";
import { getMapCenter } from "@utils/location";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useController } from "react-hook-form";

import { Field } from "@/components/ui/field";
import { InputGroup } from "@/components/ui/input-group";

const LocationAutocomplete = dynamic(() => import("./location-autocomplete"), { ssr: false });

export const LocationPicker = () => {
  const { t } = useTranslation();
  const { latitude: lat, longitude: lng, zoom: initialZoom } = getMapCenter(4);

  const fieldLocationName = useController({ name: "location", defaultValue: "" });
  const fieldLocationLat = useController({
    name: "latitude",
    defaultValue: INVALID_COORDINATE.LATITUDE
  });
  const fieldLocationLng = useController({
    name: "longitude",
    defaultValue: INVALID_COORDINATE.LONGITUDE
  });

  const coordinates = useMemo(
    () => ({
      lat: fieldLocationLat.field.value,
      lng: fieldLocationLng.field.value
    }),
    [fieldLocationLat, fieldLocationLng]
  );

  const setCoordinates = ({ lat, lng }) => {
    fieldLocationLat.field.onChange(lat);
    fieldLocationLng.field.onChange(lng);
  };

  const { open, onToggle } = useDisclosure();
  const [zoom, setZoom] = useState(initialZoom);
  const [center, setCenter] = useState({ lat, lng });
  const [scriptActive, setScriptActive] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scriptActive || typeof IntersectionObserver === "undefined") return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setScriptActive(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scriptActive]);

  if (scriptActive) {
    return (
      <LocationAutocomplete
        fieldLocationName={fieldLocationName}
        coordinates={coordinates}
        setCoordinates={setCoordinates}
        open={open}
        onToggle={onToggle}
        zoom={zoom}
        setZoom={setZoom}
        center={center}
        setCenter={setCenter}
      />
    );
  }

  return (
    <Box ref={containerRef} mb={4}>
      <Field
        invalid={!!fieldLocationName.fieldState.error}
        errorText={fieldLocationName.fieldState?.error?.message}
        label={t("user:location")}
      >
        <InputGroup
          width={"full"}
          flex="1"
          className="places-search"
          endElement={
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                setScriptActive(true);
                onToggle();
              }}
            >
              {t(open ? "form:map.hide" : "form:map.show")}
            </Button>
          }
        >
          <Input
            {...fieldLocationName.field}
            onFocus={() => setScriptActive(true)}
            required={false}
            pr="5rem"
          />
        </InputGroup>
      </Field>
    </Box>
  );
};
