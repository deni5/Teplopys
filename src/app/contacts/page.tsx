import { ContactView, contactMetadata } from "@/components/site/contact-view";

export const metadata = contactMetadata("uk");

export default function ContactsPage() {
  return <ContactView locale="uk" />;
}
