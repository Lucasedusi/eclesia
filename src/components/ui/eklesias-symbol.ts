"use client";

import styled from "styled-components";

// A marca acompanha um nome visível ou acessível. A logo da igreja é independente.
export const EklesiasSymbol = styled.img.attrs<{ $tone: "white" | "blue"; $size: number }>(
  ({ $tone, $size }) => ({
    src: $tone === "white"
      ? "/identidade/v1-1/marca/eklesias-b3-branco.svg"
      : "/identidade/v1-1/marca/eklesias-b3-azul.svg",
    width: $size,
    height: $size,
    alt: "",
  }),
)`
  display: block;
  flex: none;
`;
