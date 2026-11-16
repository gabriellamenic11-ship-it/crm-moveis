"use client";

import { useEffect } from "react";

// Liga os efeitos da página inicial: o conteúdo ".revelar" sobe ao chegar na tela,
// e a luz dos ".cartao-luz" segue o cursor do mouse.
export default function EfeitosPagina() {
  useEffect(() => {
    const elementos = [...document.querySelectorAll(".revelar")];
    // Navegador sem o sensor de rolagem: mostra tudo de uma vez.
    if (!("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("revelado"));
      return;
    }
    const observador = new IntersectionObserver(
      (itens) => itens.forEach((i) => {
        if (i.isIntersecting) {
          i.target.classList.add("revelado");
          observador.unobserve(i.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    elementos.forEach((el) => {
      // O que já está na tela ao abrir aparece na hora; o resto, ao rolar.
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("revelado");
      else observador.observe(el);
    });

    const seguirMouse = (e: MouseEvent) => {
      const cartao = (e.target as HTMLElement).closest<HTMLElement>(".cartao-luz");
      if (!cartao) return;
      const caixa = cartao.getBoundingClientRect();
      cartao.style.setProperty("--x", `${e.clientX - caixa.left}px`);
      cartao.style.setProperty("--y", `${e.clientY - caixa.top}px`);
    };
    document.addEventListener("mousemove", seguirMouse);
    return () => {
      observador.disconnect();
      document.removeEventListener("mousemove", seguirMouse);
    };
  }, []);
  return null;
}
