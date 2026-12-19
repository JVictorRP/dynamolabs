/**
 * Marcas da faixa "Quem já atendemos". Os arquivos em /public/logos são versões brancas (só o desenho, fundo
 * transparente) das logos originais, com 120 px de altura; `h` é a altura de exibição (px) que equilibra o peso visual
 * entre elas (as largas ficam mais baixas, as quadradas mais altas). `w` é a largura natural a 120 px de altura.
 */
export type ClientLogo = { id: string; name: string; w: number; h: number };

export const CLIENT_LOGOS: readonly ClientLogo[] = [
  { id: "grupo-vila-porto", name: "Grupo Vila Porto", w: 219, h: 64 },
  { id: "vila-porto", name: "Vila Porto", w: 492, h: 44 },
  { id: "ville-du-vin", name: "Ville du Vin", w: 545, h: 40 },
  { id: "senhora-da-penha", name: "Senhora da Penha Transporte e Armazenagem", w: 584, h: 46 },
  { id: "vila-porto-vinhos", name: "Vila Porto Vinhos", w: 334, h: 52 },
  { id: "oficina-de-negocios", name: "Oficina de Negócios", w: 695, h: 36 },
  { id: "sicoob", name: "Sicoob", w: 535, h: 36 },
  { id: "itau", name: "Itaú", w: 119, h: 52 },
  { id: "vila-porto-vinhos-vertical", name: "Vila Porto Vinhos (versão vertical)", w: 151, h: 66 },
  { id: "grupo-aguia-branca", name: "Grupo Águia Branca", w: 357, h: 48 },
  { id: "mobilli", name: "Mobilli", w: 325, h: 46 },
  { id: "inviktus", name: "Inviktus", w: 629, h: 34 },
  { id: "velobox", name: "Velobox", w: 518, h: 40 },
  { id: "yamaha", name: "Yamaha", w: 510, h: 30 },
];
