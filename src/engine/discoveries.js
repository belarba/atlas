import { xorshift } from './noise.js';

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

const TRAITS = {
  flora: {
    prefixes: ['Pseudo-', 'Quase-', 'Proto-', 'Semi-', 'Neo-', 'Para-', ''],
    bases: {
      costa: ['alga', 'coral-mole', 'erva-salgada', 'lirio-mareal', 'musgo-de-rocha'],
      praia: ['palmeira-ana', 'cacto-de-areia', 'junco-dourado', 'erva-do-sal', 'alga-de-praia'],
      planicie: ['girassol', 'trevo', 'capim', 'dente-de-leao', 'malva'],
      floresta: ['cogumelo', 'samambaia', 'orquidea', 'liana', 'parasita'],
      'terras altas': ['liquen', 'arbusto', 'erva-do-vento', 'flor-de-pedra', 'musgo'],
      montanha: ['flor-de-gelo', 'cacto-alpino', 'musgo-de-neve', 'raiz-de-rocha', 'liquen-dourado'],
      pico: ['cristal-vegetal', 'flor-perpetua', 'esporo-eterno', 'semente-congelada', 'liquen-celeste'],
    },
    suffixes: [' luminoso', ' noturno', ' suspeito', ' improvavel', ' hesitante', ' teimoso', ' melancolico', ' sonolento', ''],
    behaviors: [
      'Parece mudar de cor quando ninguem esta olhando.',
      'Emite um som quase imperceptivel ao amanhecer.',
      'Os locais dizem que traz sorte. Ou azar. Ninguem concorda.',
      'Cresce sempre inclinado para o norte, sem razao aparente.',
      'Tem um cheiro que lembra algo que nunca experimentei.',
      'Desaparece durante tempestades e reaparece no dia seguinte.',
      'As raizes parecem formar padroes geometricos no solo.',
      'Nenhum inseto se aproxima. Achei isto... revelador.',
      'Vi um exemplar maior na semana passada. Ou sonhei.',
      'Resiste a qualquer tentativa de ser transplantado.',
    ],
  },
  fauna: {
    prefixes: ['Grande-', 'Pequeno-', 'Falso-', 'Verdadeiro-', 'Quase-', ''],
    bases: {
      costa: ['caranguejo', 'gaivota', 'peixe-voador', 'tartaruga', 'polvo'],
      praia: ['estrela-do-mar', 'pelicano', 'iguana', 'ermitao', 'medusa-de-praia'],
      planicie: ['coelho', 'raposa', 'coruja', 'lagarto', 'besouro'],
      floresta: ['macaco', 'serpente', 'sapo', 'papagaio', 'jaguatirica'],
      'terras altas': ['aguia', 'cabra-montesa', 'falcao', 'lobo', 'marmota'],
      montanha: ['condor', 'lhama', 'gato-das-neves', 'ibex', 'corvo-alpino'],
      pico: ['criatura-do-gelo', 'fantasma-alado', 'sombra-peluda', 'eco-com-patas', 'bicho-do-silencio'],
    },
    suffixes: [' de tres olhos', ' silencioso', ' curioso', ' relutante', ' sorridente', ' transparente', ' indeciso', ''],
    behaviors: [
      'Segue exploradores a uma distancia respeitavel.',
      'Parece entender portugues, mas recusa-se a demonstrar.',
      'Dorme de olhos abertos. Pelo menos, acho que esta dormindo.',
      'Coleciona pedras brilhantes e esconde-as em buracos.',
      'Imita sons de passos humanos durante a noite.',
      'Nunca foi visto duas vezes no mesmo lugar.',
      'Os locais insistem que este animal nao existe. Eu vi.',
      'Demonstra uma preferencia clara pela mao esquerda.',
      'Faz um barulho que so se ouve de costas.',
      'Parece ter uma rotina diaria muito bem definida. Melhor que a minha.',
    ],
  },
  phenomenon: {
    prefixes: [''],
    bases: {
      costa: ['Corrente invertida', 'Brilho submarino', 'Mare que nao volta', 'Eco das ondas'],
      praia: ['Areia que canta', 'Pegadas que aparecem sozinhas', 'Ondas em espiral', 'Reflexo atrasado'],
      planicie: ['Campo magnetico local', 'Sombras sem dono', 'Vento circular', 'Silencio subito'],
      floresta: ['Luz entre as arvores', 'Som de sinos distantes', 'Neblina consciente', 'Raizes que se movem'],
      'terras altas': ['Eco triplicado', 'Pedras que rolam morro acima', 'Nuvens baixas demais', 'Gravidade seletiva'],
      montanha: ['Reverberacao perpetua', 'Neve que cai para cima', 'Temperatura impossivel', 'Horizonte curvo'],
      pico: ['Aurora a meia-noite', 'Silencio absoluto', 'Tempo mais lento', 'Visao do futuro'],
    },
    suffixes: [''],
    behaviors: [
      'Acontece apenas quando ha exatamente tres testemunhas.',
      'Os instrumentos de medicao param de funcionar durante o evento.',
      'Tentei documentar com ilustracoes mas o desenho nunca parece correto.',
      'Nao encontrei referencias na literatura. Sou o primeiro? Improvavel.',
      'Acontece com mais frequencia as tercas-feiras, por razoes desconhecidas.',
      'Os locais encolhem os ombros quando pergunto sobre isto.',
      'Registrei cinco ocorrencias. Cada uma ligeiramente diferente.',
      'Suspeito que esteja relacionado com a fase da lua, mas nao tenho dados suficientes.',
      'Da segunda vez, trouxe uma testemunha. Nao aconteceu nada.',
      'A minha bussola enlouqueceu durante a observacao.',
    ],
  },
};

export function generateDiscovery(worldSeed, cityName, biome, existingCount) {
  const combinedSeed = (worldSeed ^ hashString(cityName) ^ (existingCount * 7919)) >>> 0;
  const rng = xorshift(combinedSeed || 1);

  const kindRoll = rng();
  const kind = kindRoll < 0.4 ? 'flora' : kindRoll < 0.75 ? 'fauna' : 'phenomenon';

  const pool = TRAITS[kind];
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];

  const biomePool = pool.bases[biome] || pool.bases['planicie'];

  const prefix = pick(pool.prefixes);
  const base = pick(biomePool);
  const suffix = pick(pool.suffixes);
  const behavior = pick(pool.behaviors);

  const title = `${prefix}${base}${suffix}`.trim();

  const bodyParts = [behavior];
  if (rng() > 0.5) {
    const second = pick(pool.behaviors);
    if (second !== behavior) bodyParts.push(second);
  }

  return { kind, title, body: bodyParts.join('\n\n') };
}
