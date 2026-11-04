import { Admin } from "@/components/commerce/Admin";
export const metadata = {
  title: "Owner workspace",
  robots: { index: false, follow: false },
};
export default function StudioPage() {
  return (
    <main id="main">
      <Admin />
    </main>
  );
}
