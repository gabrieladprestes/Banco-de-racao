import "./layoutBemEstar.css";
import { CustomAcessibilidade } from "@/components/CustomAcessibilidade/CustomAcessibilidade";
import { CustomHeader } from "@/components/CustomHeader/CustomHeader";
import { CustomNavBar } from "@/components/CustomNavBar/CustomNavBar";
import { CustomFooter } from "@/components/CustomFooter/CustomFooter";
import { VLibrasWidget } from "@/components/VLibrasWidget/VLibrasWidget";
import { CustomFiltroDaltonismo } from "@/components/CustomFiltroDaltonismo/CustomFiltroDaltonismo";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CustomAcessibilidade />

      <CustomHeader />

      <CustomNavBar />

      {children}

      <CustomFooter />

      <VLibrasWidget />
      <CustomFiltroDaltonismo />
    </>
  );
}
