"use client";

import { startTransition, type FormEvent } from "react";

// What's in a form, with the button that was pressed (its name and value), like a normal form submit sends.
export function readForm(e: FormEvent<HTMLFormElement>) {
  const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
  return new FormData(e.currentTarget, submitter && submitter.name ? submitter : null);
}

// Sends a form to a server action without clearing it. React empties a <form action> after every submit,
// which wipes what people typed when the server answers with an error. Use as <form onSubmit={keepValues(action)}>.
export function keepValues(dispatch: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = readForm(e);
    startTransition(() => dispatch(data));
  };
}
