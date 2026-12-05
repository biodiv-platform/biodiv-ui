import { Box, Input, Textarea } from "@chakra-ui/react";
import { useCallback, useEffect, useRef } from "react";
import { useController } from "react-hook-form";

import { Field } from "../ui/field";

interface ITextBoxProps {
  id?: string;
  name: string;
  label: string;
  type?: string;
  mb?: number;
  disabled?: boolean;
  hint?: string;
  style?;
  maxLength?;
  isRequired?: boolean;
  showLabel?: boolean;
  hidden?;
  autoComplete?;
  onChangeCallback?;
  multiline?: boolean;
  placeholder?: string;
  helperText?: string;
}

export const TextBoxField = ({
  id,
  name,
  label,
  type = "text",
  mb = 4,
  disabled,
  hint,
  isRequired,
  showLabel = true,
  maxLength,
  hidden,
  autoComplete,
  onChangeCallback,
  multiline = false,
  placeholder,
  helperText,
  ...props
}: ITextBoxProps) => {
  const { field, fieldState } = useController({
    name,
    defaultValue: "" // to prevent uncontrolled to controlled error
  });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    if (multiline && textareaRef.current) {
      textareaRef.current.style.height = "inherit";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [multiline]);

  useEffect(() => {
    adjustHeight();
  }, [field.value, adjustHeight]);

  const InputComponent = multiline ? Textarea : Input;

  return (
    <Field
      invalid={!!fieldState.error}
      mb={mb}
      hidden={hidden}
      htmlFor={id || name}
      label={showLabel ? label : undefined}
      required={isRequired}
      errorText={fieldState?.error?.message}
      helperText={helperText}
      {...props}
    >
      <InputComponent
        id={id || name}
        placeholder={placeholder}
        type={type}
        maxLength={maxLength}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-label={!showLabel ? label : undefined}
        resize="none"
        overflow="hidden"
        rows={1}
        {...field}
        onChange={(e) => {
          field.onChange(e);
          onChangeCallback && onChangeCallback(e);
          adjustHeight();
        }}
        ref={(element) => {
          if (multiline) {
            textareaRef.current = element;
          }
          field.ref(element);
        }}
        css={
          multiline
            ? {
                "&": {
                  minHeight: "40px",
                  height: "auto"
                }
              }
            : undefined
        }
      />
      {maxLength && field.value && (
        <Box color="gray.600" fontSize="xs" mt={1}>
          {`${field.value.length}/${maxLength}`}
        </Box>
      )}
      {hint && (
        <Box color="gray.600" fontSize="xs" mt={1}>
          {hint}
        </Box>
      )}
    </Field>
  );
};
