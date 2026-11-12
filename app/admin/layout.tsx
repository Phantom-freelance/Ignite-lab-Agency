import { notFound } from "next/navigation";

// Prototype admin screens stay unavailable until server-authorized operations exist.
export default function AdminLayout() {
  notFound();
}
