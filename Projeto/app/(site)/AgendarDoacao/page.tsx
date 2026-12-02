"use client";

import { Formik } from "formik";
import { CustomAgendarAviso } from "@/components/CustomAgendarAviso/CustomAgendarAviso";
import { CustomAgendarSection } from "@/components/CustomAgendarSection/CustomAgendarSection";
import { CustomAgendarForm } from "@/components/CustomAgendarForm/CustomAgendarForm";
import { CustomAgendarSelectInput } from "@/components/CustomAgendarSelectInput/CustomAgendarSelectInput";
import { CustomAgendarNumberInput } from "@/components/CustomAgendarNumberInput/CustomAgendarNumberInput";
import { CustomAgendarDateInput } from "@/components/CustomAgendarDateInput/CustomAgendarDateInput";
import { CustomAgendarButton } from "@/components/CustomAgendarButton/CustomAgendarButton";
import { IAgendarSelectInput } from "@/interfaces/agendarSelectInput.interface";
import { SITE_API_URL, cabecalhosApi } from "@/services/api";

export default function AgendarDoacao() {
    const url: string = SITE_API_URL;

    const dadosIniciais = {
        tipoProduto: "",
        quantidadeDoacao: "",
        dataDoacao: ""
    }

    // Cada opção corresponde a um produto do estoque (o Server faz a ligação: RC001, RG001, PC001)
    const tipoProdutoOptions: IAgendarSelectInput[] = [
        { id: 1, value: "racao_cachorro", text: "Ração para cachorro"},
        { id: 2, value: "racao_gato", text: "Ração para gato"},
        { id: 3, value: "petisco", text: "Petisco"}
    ];

    return(
        <>
            <CustomAgendarAviso firstText="Aceitamos apenas suprimentos lacrados e com a validade e lote de fabricação aparente." secondText={true} />

            <CustomAgendarSection>
                <Formik
                    initialValues={dadosIniciais}
                    enableReinitialize
                    onSubmit={async (values, {resetForm}) => {
                        try {
                            const body = {
                                tipo: values.tipoProduto,
                                quantidade: values.quantidadeDoacao,
                                dataAgendada: values.dataDoacao
                            };

                            const response = await fetch(`${url}/agendarDoacao`, {
                                method: "POST",
                                headers: cabecalhosApi({ "Content-Type": "application/json" }),
                                body: JSON.stringify(body)
                            })

                            const data = await response.json().catch(() => null);

                            if (!response.ok) {
                                // Mostra o motivo que o servidor mandou (ex.: "Informe a quantidade em kg...")
                                alert(data?.erro ?? "Erro ao realizar o agendamento.");
                                return;
                            }
                            if (data?.MS == "OK"){
                                alert("Agendamento realizado com sucesso!");
                            }
                            resetForm();
                        } catch (error) {
                            console.error(error)
                            alert("Erro ao realizar o agendamento.")
                        }
                    }}
                >
                    {({ values }) => (
                        <CustomAgendarForm>
                            <CustomAgendarSelectInput forId="tipo" label="Tipo de produto" name="tipoProduto" options={tipoProdutoOptions} />

                            {/* Ração é doada em quilos; petisco, em gramas (é assim que fica gravado no banco) */}
                            <CustomAgendarNumberInput
                                forId="quantidade"
                                label={values.tipoProduto === "petisco" ? "Quantidade (gramas)" : "Quantidade (kg)"}
                                name="quantidadeDoacao"
                                placeholder={values.tipoProduto === "petisco" ? "Ex.: 500" : "Ex.: 10"}
                            />

                            <CustomAgendarDateInput forId="data" label="Selecione um dia" name="dataDoacao" />

                            <CustomAgendarButton title="Agendar Doação" />
                        </CustomAgendarForm>
                    )}
                </Formik>
                <></>
            </CustomAgendarSection>
        </>
    )
}