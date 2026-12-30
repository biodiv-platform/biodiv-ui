import { Badge, Table, Text } from "@chakra-ui/react";
import ExternalBlueLink from "@components/@core/blue-link/external";
import SITE_CONFIG from "@configs/site-config";
import { axGetLicenseList } from "@services/resources.service";
import { useEffect, useState } from "react";

import {
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  AccordionRoot
} from "@/components/ui/accordion";

type License = { label: string; value: string; url?: string };

/** The site's licenses, so the License cells of the sheet can be written to match them */
const LicenseList = () => {
  const [licenses, setLicenses] = useState<License[]>([]);

  useEffect(() => {
    axGetLicenseList().then(({ data }) => setLicenses(data));
  }, []);

  if (licenses.length === 0) return null;

  return (
    <AccordionRoot collapsible variant="enclosed" mb={4}>
      <AccordionItem value="licenses">
        <AccordionItemTrigger>Available licenses ({licenses.length})</AccordionItemTrigger>
        <AccordionItemContent>
          <Text mb={2} fontSize="sm" color="gray.600">
            In your sheet&apos;s license columns, write the name or the id shown here. Capitals,
            spaces and symbols don&apos;t matter. A license that is blank or isn&apos;t in this list
            gets the default one, with a warning.
          </Text>
          <Table.ScrollArea>
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader>Name</Table.ColumnHeader>
                  <Table.ColumnHeader>Id</Table.ColumnHeader>
                  <Table.ColumnHeader>Details</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {licenses.map(({ label, value, url }) => (
                  <Table.Row key={value}>
                    <Table.Cell whiteSpace="nowrap">
                      {label}
                      {value === String(SITE_CONFIG.LICENSE.DEFAULT) && (
                        <Badge ml={2} colorPalette="blue">
                          Default
                        </Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>{value}</Table.Cell>
                    <Table.Cell>
                      {url ? (
                        <ExternalBlueLink href={url} target="_blank" rel="noreferrer">
                          {url}
                        </ExternalBlueLink>
                      ) : (
                        "—"
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>
        </AccordionItemContent>
      </AccordionItem>
    </AccordionRoot>
  );
};

export default LicenseList;
