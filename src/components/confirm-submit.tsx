"use client";

import { Submit } from "./submit";

export function ConfirmSubmit({
  action,
  message,
  children,
  className,
  fields,
}: {
  action: (formData: FormData) => void | Promise<void>;
  message: string;
  children: React.ReactNode;
  className?: string;
  fields?: Record<string, string>;
}) {
  return (
    <form
      className="inline"
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {Object.entries(fields ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Submit className={className}>{children}</Submit>
    </form>
  );
}
