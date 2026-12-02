import ReciboAgendamento from "@/components/CustomRecibo/ReciboAgendamento";

// Aberta pelo Histórico de Doações: /ReciboDoacao?id=<Id_agendamento>
export default async function Doador({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await searchParams;

  return (
    <main>
      <ReciboAgendamento id={typeof id === "string" ? id : undefined} tipo="Doacao" />
    </main>
  );
}
