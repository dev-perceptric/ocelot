import { permanentRedirect } from "next/navigation";

// The employer page became the page for posting a job, which leads straight to the job form.
export default function ForEmployers() {
  permanentRedirect("/post-a-job");
}
