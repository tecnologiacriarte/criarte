import { formatPhone } from "./phone";

export function PhoneInput({
  value,
  disabled,
  required,
}: {
  value: string;
  disabled?: boolean;
  required?: boolean;
}) {
  return (
    <input
      name="phone"
      type="tel"
      autoComplete="off"
      maxLength={32}
      placeholder="+55 (11) 99999-9999"
      defaultValue={formatPhone(value)}
      disabled={disabled}
      required={required}
      onChange={(event) => {
        const input = event.currentTarget;
        // Evite deslocar o cursor em edições no meio do número.
        if (
          input.selectionStart === input.value.length &&
          !(event.nativeEvent as InputEvent).inputType?.startsWith("delete")
        )
          input.value = formatPhone(input.value, true);
      }}
      onBlur={(event) => {
        const input = event.currentTarget;
        input.value = formatPhone(input.value);
      }}
    />
  );
}
