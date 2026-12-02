"use client";

import styles from "./CadastroAnimal.module.css";
import { CustomPetTextInput } from "@/components/CustomPetTextInput/CustomPetTextInput";
import { CustomPetSelectInput } from "@/components/CustomPetSelectInput/CustomPetSelectInput";
import { IPetSelectInput } from "@/interfaces/petSelectInput.interface";
import { CustomRadioContainer } from "@/components/CustomRadioContainer/CustomRadioContainer";
import { CustomRadioInput } from "@/components/CustomRadioInput/CustomRadioInput";
import { CustomRadioTextInput } from "@/components/CustomRadioTextInput/CustomRadioTextInput";
import { useState } from "react";
import { Formik, Form } from "formik";
import { SITE_API_URL, cabecalhosApi } from "@/services/api";

export default function CadastroAnimal() {
  const url: string = SITE_API_URL;

  const [arquivoFoto, setArquivoFoto] = useState<File | null>(null);
  const [previewFoto, setPreviewFoto] = useState<string | null>(null);

  // Os "value" seguem o formato gravado no banco (tabela Animal)
  const idadeSelect: IPetSelectInput[] = [
    { id: 1, value: "Filhote", text: "Filhote"},
    { id: 2, value: "Adulto", text: "Adulto"},
    { id: 3, value: "Sênior", text: "Sênior"}
  ];

  const porteSelect: IPetSelectInput[] = [
    { id: 1, value: "Pequeno", text: "Pequeno"},
    { id: 2, value: "Médio", text: "Médio"},
    { id: 3, value: "Grande", text: "Grande"}
  ];

  const valoresIniciais = {
    nomePet: "",
    idadePet: "",
    portePet: "",
    especie: "",
    sexo: "",
    castrado: "",
    microchipado: "",
    microchipado_texto: ""
  };

  // const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>, setFieldValue: (field: string, value: any) => void) => {
  //   const file = e.currentTarget.files?.[0];
  //   if (file) {
  //     const photoUrl = URL.createObjectURL(file);
  //     setPreviewFoto(photoUrl);

  //     setFieldValue("fotoPet", file)
  //   }
  // }

  return (
    <>
      <section style={styles} className={styles.container}>
        <div style={styles} className={styles.container_title} >
          <h1>Cadastre seu animalzinho!!</h1>
        </div>

        <Formik 
          initialValues={valoresIniciais} 
          enableReinitialize
          onSubmit={async (values, { resetForm }) => {
            try {
              const formData = new FormData();
              formData.append("nome", values.nomePet);
              formData.append("idade", values.idadePet);
              formData.append("porte", values.portePet);
              formData.append("especie", values.especie);
              formData.append("sexo", values.sexo);
              formData.append("castrado", values.castrado);
              // Só envia o número do microchip quando a opção "Sim" está marcada
              formData.append("microchip", values.microchipado === "sim" ? values.microchipado_texto.trim() : "");

              if (arquivoFoto) {
                formData.append("foto", arquivoFoto);
              }

              // Sem Content-Type: o navegador monta o multipart/form-data sozinho
              const response = await fetch(`${url}/cadastrarPet`, {
                method: "POST",
                headers: cabecalhosApi(),
                body: formData
              })

              if (!response.ok) {
                throw new Error("Erro ao cadastrar animal.")
              }
              console.log(formData)
              alert("Animal cadastrado com sucesso!");
              resetForm();
              setArquivoFoto(null);
              setPreviewFoto(null);
            } catch (error) {
              console.error(error);
              alert("Erro ao cadastrar animal.");
            }
          }} 
        >
          {() => (
            <Form style={styles} id={styles.form}>
              <section style={styles} className={styles.section} >
                <div style={styles} className={styles.photo_container} >
                  <label style={styles} className={styles.pet_photo}>
                    <input 
                      type="file" 
                      accept="image/*"
                      style={styles}
                      id={styles.photo_input}
                      onChange={(e) => {
                        const file = e.currentTarget.files?.[0]
                        if (!file) return;

                        setArquivoFoto(file);
                        setPreviewFoto(URL.createObjectURL(file));
                      }}
                    />
                    {previewFoto ? (
                      <img 
                        src={previewFoto}
                        alt="Preview da foto do pet"
                        style={styles}
                        className={styles.photo}
                      />
                    ): (
                      <span style={styles} className={styles.photo_image} >Foto do pet</span>
                    )}
                  </label>
                </div>

                <div style={styles} className={styles.inputs_container} >
                  <CustomPetTextInput 
                    name="nomePet" 
                    label="Nome" 
                    placeholder="Digite aqui" 
                  />
                  
                  <CustomPetSelectInput 
                    forId="idade" 
                    label="Idade" 
                    name="idadePet" 
                    options={idadeSelect} 
                  />
                  
                  <CustomPetSelectInput 
                    forId="porte" 
                    label="Porte" 
                    name="portePet" 
                    options={porteSelect} 
                  />
                </div>
              </section>
            

              <CustomRadioContainer>
                <CustomRadioInput 
                  title="Espécie" 
                  name="especie" 
                  firstValue="Felino"
                  firstLabel="Felino"
                  secondValue="Canino"
                  secondLabel="Canino"
                />
                <CustomRadioInput
                  title="Sexo"
                  name="sexo"
                  firstValue="M"
                  firstLabel="Macho"
                  secondValue="F"
                  secondLabel="Fêmea"
                />
                <CustomRadioInput
                  title="Castrado"
                  name="castrado"
                  firstValue="1"
                  firstLabel="Sim"
                  secondValue="0"
                  secondLabel="Não"
                />
                <CustomRadioTextInput 
                  title="Microchipado" 
                  name="microchipado" 
                  firstValue="sim" 
                  firstLabel="Sim" 
                  secondValue="nao" 
                  secondLabel="Não" 
                  placeholder="Nº do microchip"
                  maxLength={19}
                />
              </CustomRadioContainer>

              <button style={styles} id={styles.submit} type="submit">Cadastrar</button>
            </Form>
          )}
        </Formik>
      </section>
    </>
  );
}
