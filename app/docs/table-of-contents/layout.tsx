import { docMetadata } from "@/lib/docs/metadata";

export const metadata = docMetadata("table-of-contents");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
