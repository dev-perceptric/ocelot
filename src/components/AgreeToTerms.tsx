import Link from "next/link";
import { Checkbox } from "@/components/ui";
import { TERMS_VERSION } from "@/lib/apiTerms";

// The box to agree to the API terms, never ticked in advance. The terms open in a new tab, so the form keeps its answers.
export function AgreeToTerms() {
  return (
    <Checkbox id="terms" name="terms" value={TERMS_VERSION} required
      label={<>I have read and agree to the <Link href="/terms/api" target="_blank" className="underline">API Terms of Service</Link> on behalf of the business I represent.</>} />
  );
}
