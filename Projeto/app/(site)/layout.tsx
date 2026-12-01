import "./layoutBemEstar.css";
import { CustomAcessibilidade } from "@/components/CustomAcessibilidade/CustomAcessibilidade";
import { CustomHeader } from "@/components/CustomHeader/CustomHeader";
import { CustomNavBar } from "@/components/CustomNavBar/CustomNavBar";
import { CustomFooter } from "@/components/CustomFooter/CustomFooter";
import { VLibrasWidget } from "@/components/VLibrasWidget/VLibrasWidget";
import { CustomFiltroDaltonismo } from "@/components/CustomFiltroDaltonismo/CustomFiltroDaltonismo";

// Layout das páginas públicas, com o cabeçalho, a navegação e o rodapé do módulo da Home
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* <!-- Icones Acessibilidade --> */}
      <CustomAcessibilidade />

      {/* <!-- Cabeçalho Principal - Header --> */}
      <CustomHeader />

      {/* <!-- Navegação --> */}
      <CustomNavBar />

      {children}

      {/* <!-- Rodapé --> */}
      <CustomFooter />

      {/* <!-- Acessibilidade: VLibras e filtro de daltonismo --> */}
      <VLibrasWidget />
      <CustomFiltroDaltonismo />
    </>
  );
}
