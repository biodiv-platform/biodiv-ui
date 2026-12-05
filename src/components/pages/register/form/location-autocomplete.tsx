import { Box, Button, Input } from "@chakra-ui/react";
import SITE_CONFIG from "@configs/site-config";
import { Autocomplete, LoadScriptNext } from "@react-google-maps/api";
import { AUTOCOMPLETE_FIELDS, GMAP_LIBRARIES } from "@static/location";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useState } from "react";

import { Field } from "@/components/ui/field";
import { InputGroup } from "@/components/ui/input-group";

import LocationMap from "../../observation/create/form/location/map";

export default function LocationAutocomplete({
  fieldLocationName,
  coordinates,
  setCoordinates,
  open,
  onToggle,
  zoom,
  setZoom,
  center,
  setCenter
}) {
  const { t } = useTranslation();
  const [searchBoxRef, setSearchBoxRef] = useState<any>();
  const [suggestion, setSuggestion] = useState<any>();

  useEffect(() => {
    if (suggestion) {
      const point = {
        lat: suggestion.geometry.location.lat(),
        lng: suggestion.geometry.location.lng()
      };
      setZoom(18);
      setCenter(point);
      fieldLocationName.field.onChange(suggestion.formatted_address);
      setCoordinates(point);
    }
  }, [suggestion]);

  const handleOnSearchSelected = async () => {
    setSuggestion(searchBoxRef.getPlace());
  };

  return (
    <LoadScriptNext
      id="user-registration-map-script-loader"
      googleMapsApiKey={SITE_CONFIG.TOKENS.GMAP}
      region={SITE_CONFIG.MAP.COUNTRY}
      libraries={GMAP_LIBRARIES}
    >
      <>
        <Box mb={4}>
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
                <Button variant="plain" size="sm" onClick={onToggle}>
                  {t(open ? "form:map.hide" : "form:map.show")}
                </Button>
              }
            >
              <Autocomplete
                onLoad={setSearchBoxRef}
                onPlaceChanged={handleOnSearchSelected}
                fields={AUTOCOMPLETE_FIELDS}
              >
                <Input {...fieldLocationName.field} required={false} pr="5rem" />
              </Autocomplete>
            </InputGroup>
          </Field>
        </Box>
        <LocationMap
          coordinates={coordinates}
          setCoordinates={setCoordinates}
          isOpen={open}
          onTextUpdate={fieldLocationName.field.onChange}
          zoom={zoom}
          center={center}
        />
      </>
    </LoadScriptNext>
  );
}
