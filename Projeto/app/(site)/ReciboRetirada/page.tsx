import ReciboAgendamento from "@/components/CustomRecibo/ReciboAgendamento";

// Aberta pelo Histórico de Retiradas: /ReciboRetirada?id=<Id_agendamento>
export default async function Doacao({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await searchParams;

  return (
    <main>
      <ReciboAgendamento id={typeof id === "string" ? id : undefined} tipo="Retirada" />
    </main>
  );
}
