export const DEFAULT_BASIS_OF_RECORD = "HUMAN_OBSERVATION";
export const DEFAULT_BASIS_OF_DATA = "PRIMARY_OBSERVATION";

export const BASIS_OF_RECORD = [
  { label: "Fossil Specimen", value: "FOSSIL_SPECIMEN" },
  { label: "Human Observation", value: "HUMAN_OBSERVATION" },
  { label: "Literature", value: "LITERATURE" },
  { label: "Living Specimen", value: "LIVING_SPECIMEN" },
  { label: "Machine Observation", value: "MACHINE_OBSERVATION" },
  { label: "Material Sample", value: "MATERIAL_SAMPLE" },
  { label: "Observation", value: "OBSERVATION" },
  { label: "Preserved Specimen", value: "PRESERVED_SPECIMEN" },
  { label: "Primary Observation", value: "PRIMARY_OBSERVATION" },
  { label: "Unknown", value: "UNKNOWN" }
];

export const BASIS_OF_DATA = [
  { label: "Primary Observation", value: "PRIMARY_OBSERVATION" },
  { label: "Secondary Data", value: "SECONDARY_DATA" }
];

export const sortByOptions = [
  { name: "common:list.sort_options.last_updated", key: "lastRevised" },
  { name: "common:list.sort_options.latest", key: "createdOn" }
];

export const DATATABLE_TYPE = {
  OBSERVATIONS: "OBSERVATIONS",
  SPECIES: "SPECIES"
};

export const DATATABLE_LIST_TITLE = {
  [DATATABLE_TYPE.OBSERVATIONS]: "datatable:list.title_observations",
  [DATATABLE_TYPE.SPECIES]: "datatable:list.title_species"
};

export const DATATABLE_TYPE_LABEL = {
  [DATATABLE_TYPE.OBSERVATIONS]: "datatable:type_options.observations",
  [DATATABLE_TYPE.SPECIES]: "datatable:type_options.species"
};
