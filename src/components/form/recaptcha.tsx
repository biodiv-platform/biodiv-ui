import { Box } from "@chakra-ui/react";
import SITE_CONFIG from "@configs/site-config";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useController } from "react-hook-form";

import { Field } from "../ui/field";

const ReCaptcha: any = dynamic(() => import("react-google-recaptcha"), { ssr: false });

interface IRecaptchaProps {
  name: string;
  label?: string;
  mb?: number;
  hint?: string;
}

export const RecaptchaField = ({ name, label, hint, mb = 4, ...props }: IRecaptchaProps) => {
  const { field, fieldState } = useController({ name, defaultValue: null });
  const [shouldLoad, setShouldLoad] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shouldLoad || typeof IntersectionObserver === "undefined") return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <Field invalid={!!fieldState.error} mb={mb} errorText={fieldState?.error?.message} {...props}>
      {label && <Field label={label} />}
      <Box ref={containerRef} minH="78px">
        {shouldLoad && (
          <ReCaptcha
            sitekey={SITE_CONFIG.TOKENS.RECAPTCHA}
            onExpired={field.onChange}
            onChange={field.onChange}
          />
        )}
      </Box>
      {hint && <Field color="gray.600" helperText={hint}></Field>}
    </Field>
  );
};
