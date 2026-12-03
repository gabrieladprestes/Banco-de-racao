import ReciboAgendamento from "@/components/CustomRecibo/ReciboAgendamento";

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
