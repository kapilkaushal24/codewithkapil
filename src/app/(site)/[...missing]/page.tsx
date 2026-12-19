import { notFound } from "next/navigation";

// Any unknown address renders the site's 404 page inside the normal header and footer.
export default function Missing() {
  notFound();
}
