import { Box } from "@chakra-ui/react";
import styled from "@emotion/styled";
import { getInjectableHTML } from "@utils/text";
import { Mq } from "mq-styled-components";

const DescriptionBox = styled.div`
  max-width: 100%;
  overflow-x: auto;
  overflow-wrap: anywhere;

  p {
    margin-bottom: 1rem;
    font-size: 1.125rem;
    color: var(--chakra-colors-gray-600);
  }

  img {
    max-width: 100%;
    height: auto;
  }

  table {
    max-width: 100%;
  }

  h2,
  h3 {
    margin-top: 0.2rem;
    font-size: 2rem;
    margin-bottom: 1.5rem;
    font-weight: 600;
  }

  h3 {
    font-size: 1.5rem;
  }

  table a,
  .group-partners a {
    min-width: 28px;
    min-height: 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 6px;
  }

  .group-partners {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    justify-items: center;
    a,
    img {
      display: inline;
    }
  }

  ${Mq.max.sm} {
    table,
    table tbody,
    table tr,
    table td {
      display: block;
      width: 100% !important;
      height: auto !important;
    }

    table table tr {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.5rem;
    }

    table table td {
      display: inline-flex;
      width: auto !important;
    }

    .group-partners {
      grid-template-columns: repeat(2, 1fr);
    }
  }
`;

export default function HomeDescription({ description, mb = 10 }) {
  return (
    <Box
      id="description"
      mb={mb}
      as={DescriptionBox}
      dangerouslySetInnerHTML={{
        __html: getInjectableHTML(description)
      }}
    ></Box>
  );
}
