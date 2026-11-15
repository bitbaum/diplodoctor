"use client";

import { DictationField, type DictationFieldProps } from "@bitbaum/chatkit/react";
import "@bitbaum/chatkit/styles.css";
import { API } from "@/lib/routes";

/**
 * Every box a person types words into, outside the Ask chat: chatkit's
 * DictationField, so it has the same microphone as the chat (fleet rule "the
 * experience belongs to the package"). The take goes to /api/transcribe, which
 * keeps nothing; the words land in the box to read and edit like typed ones.
 */
export function TextBox(props: DictationFieldProps) {
  return <DictationField voice={{ transcribeUrl: API.transcribe, prefer: "server" }} {...props} />;
}
