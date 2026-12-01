import { H } from "./hooks.mjs";
/**
 * Textos do módulo embutidos no código (cópia de lang/pt-BR.json).
 * Garantem que as mensagens apareçam em português mesmo se o Foundry não carregar o arquivo de
 * idioma (idioma do cliente diferente de pt-BR, cache, caminho etc.). Não sobrescrevem textos já
 * carregados do arquivo de idioma.
 */
export const TEXTOS = {
  "T20VISAO": {
    "Modo": {
      "Penumbra": "Visão na Penumbra (T20)",
      "Escuro": "Visão no Escuro (T20)"
    },
    "Config": {
      "Alcance": {
        "Nome": "Alcance curto (metros)",
        "Dica": "Padrão do livro: 9 m (6 quadrados de 1,5 m). É convertido para as unidades da cena ao aplicar no token."
      },
      "UsarEfeitos": {
        "Nome": "Usar efeitos “Camuflagem leve” / “Camuflagem total” do alvo",
        "Dica": "Se o alvo tiver um efeito ativo com esse nome (antes “Na penumbra” / “Na escuridão”), ele define a iluminação do alvo no lugar do cálculo do módulo."
      },
      "FonteVisao": {
        "Nome": "De onde vem o tipo de visão (penumbra/escuro)",
        "Dica": "Define se a Visão na Penumbra/no Escuro é lida do modo de visão do token, dos sentidos/efeitos da ficha, ou do mais forte dos dois.",
        "token": "Modo de visão do token (padrão)",
        "ficha": "Ficha: sentidos ou efeitos",
        "ambos": "O mais forte entre token e ficha"
      }
    },
    "Luz": {
      "normal": "Luz normal",
      "penumbra": "Penumbra (escuridão leve)",
      "total": "Escuridão total"
    },
    "Camuflagem": {
      "nenhuma": "Sem camuflagem",
      "leve": "Camuflagem leve",
      "total": "Camuflagem total"
    },
    "Tipo": {
      "nenhuma": "Visão comum",
      "penumbra": "Visão na Penumbra",
      "escuro": "Visão no Escuro"
    },
    "Chat": {
      "Titulo": "Avaliação de visão",
      "Observador": "Observador",
      "Alvo": "Alvo",
      "Distancia": "Distância",
      "Iluminacao": "Iluminação no alvo",
      "Percebida": "Iluminação percebida",
      "Resultado": "Resultado",
      "Magica": "Escuridão mágica: nenhuma visão ajuda aqui.",
      "FaltaToken": "Selecione um token seu e mire (T) em um alvo."
    },
    "VisaoMistica": {
      "Titulo": "Visão Mística — auras detectadas",
      "TituloInspecao": "Visão Mística — inspeção de conjurador",
      "Alcance": "Auras mágicas em alcance médio ({m} m).",
      "SemAuras": "Nenhuma aura mágica em alcance médio.",
      "EscolaDesconhecida": "escola desconhecida",
      "Inativa": "O token selecionado não possui Visão Mística (sentido ou efeito na ficha).",
      "SemAlvo": "Mire (T) em uma criatura para inspecionar.",
      "NaoPercebe": "Você não consegue perceber essa criatura.",
      "ForaDeAlcance": "A criatura está fora do alcance médio ({m} m).",
      "NaoConjura": "{nome} não é capaz de lançar magias.",
      "Conjura": "{nome} é capaz de lançar magias.",
      "Aura": "Aura das magias de círculo mais alto",
      "CustoAcao": "Usar esta inspeção custa uma ação de movimento.",
      "BotaoInspecionar": "Visão Mística: inspecionar conjurador (ação de movimento)",
      "DefinirAura": "Definir aura mágica",
      "Nome": "Nome (opcional)",
      "Escola": "Escola",
      "Circulo": "Círculo",
      "Adicionar": "Adicionar",
      "Config": {
        "Nome": "Alcance médio (metros)",
        "Dica": "Padrão do livro: 30 m (20 quadrados de 1,5 m). Contado em quadrados, independente da escala da cena."
      },
      "ConfigCaminho": {
        "Nome": "Caminho dos sentidos na ficha (opcional)",
        "Dica": "Ex.: system.attributes.sentidos. Se vazio, o módulo procura sozinho em campos com 'sentido' no nome."
      },
      "SemToken": "Selecione um token para usar a Visão Mística.",
      "Atalho": {
        "Inspecionar": {
          "Nome": "Visão Mística: inspecionar conjurador",
          "Dica": "Mesmo que o ícone do chapéu de mago no HUD. Usa a criatura mirada (T) ou a que está sob o cursor. Custa uma ação de movimento."
        },
        "Relatorio": {
          "Nome": "Visão Mística: relatório de auras",
          "Dica": "Reexibe, em sussurro, as auras mágicas em alcance médio."
        }
      },
      "Regra": {
        "Nome": "Regra de diagonal para alcances",
        "Dica": "Como contar quadrados em diagonal ao medir alcances (Visão Mística e visões T20). Só vale em grade quadrada.",
        "alternada": "Alternada 1-2-1 (a segunda diagonal conta dobrado)",
        "quadrado": "Diagonal = 1 quadrado (área quadrada)",
        "euclidiana": "Euclidiana (quadrados cujo centro está no círculo)",
        "losango": "Sem diagonal (área em losango)",
        "foundry": "Seguir a regra de diagonal do Foundry (mesma da régua)",
        "alternada2": "Alternada 2-1-2 (a primeira diagonal conta dobrado)"
      },
      "Menu": {
        "Titulo": "Auras mágicas",
        "Nome": "Nome",
        "Descricao": "Descrição",
        "Remover": "Remover aura",
        "Salvar": "Salvar",
        "Cancelar": "Cancelar",
        "DeEfeitos": "Auras de efeitos ativos (somente leitura):"
      },
      "Publica": "{observador} usou uma ação de movimento para analisar {alvo} com a Visão Mística."
    },
    "Ataque": {
      "Auto": {
        "Nome": "Testar camuflagem automaticamente em ataques",
        "Dica": "Lê o cartão de ataque do sistema: para cada alvo marcado como ACERTOU, rola a chance de falha por camuflagem e acrescenta o resultado ao cartão."
      },
      "ChanceLeve": {
        "Nome": "Chance de falha: camuflagem leve (%)",
        "Dica": "Alvo na penumbra. Padrão: 20%."
      },
      "ChanceTotal": {
        "Nome": "Chance de falha: camuflagem total (%)",
        "Dica": "Alvo em escuridão total. Padrão: 50%."
      },
      "Atalho": {
        "Nome": "Testar camuflagem do ataque",
        "Dica": "Usa o token controlado (atacante) e o alvo mirado (T). Útil se a detecção automática não reconhecer o ataque."
      },
      "Situacao": "O alvo está em {luz}; visão do atacante: {visao}.",
      "Chance": "Chance de falha: {chance}% (falha se a rolagem for {chance} ou menos).",
      "Falha": "O ataque FALHA por causa da camuflagem!",
      "Passa": "O ataque não é afetado pela camuflagem.",
      "SemCamuflagem": "{atacante} enxerga {alvo} sem camuflagem: nenhuma penalidade.",
      "FaltaToken": "Controle o token atacante e mire (T) no alvo.",
      "AvisoFalha": "✗ o ataque FALHA (d100: {n} ≤ {chance})",
      "AvisoPassa": "não afetado (d100: {n} > {chance})",
      "Depuracao": {
        "Nome": "Depuração da camuflagem",
        "Dica": "Sussurra no chat o que o módulo viu em cada ataque (alvos, luz, visão, distância) e por que não houve teste."
      },
      "Detalhes": "Luz no alvo: {luz}{origem}; percebida pelo atacante: {percebida}; visão do atacante: {visao}; distância: {d} m (alcance {alc} m); escuridão da cena: {esc}.",
      "PorEfeito": " (efeito do alvo)",
      "DepDetectado": "Cartão de ataque detectado: {n} alvo(s) acertado(s) de {b} resultado(s) no cartão.",
      "DepNenhumAlvo": "Nenhum alvo para testar: todos erraram ou o token do alvo não foi achado na cena pelo nome.",
      "DepSemAtacante": "Não achei o token do atacante (nem pelo falante da mensagem, nem pelo ator do cartão).",
      "FonteVisao": "token: {modo} → {token}; ficha: {ficha}; faro: {faro}",
      "Agucados": "Sentidos Aguçados: d100 {n} falhou; nova rolagem: {n2}.",
      "AvisoNovaFalha": "✗ d100: {n} ≤ {chance}; Sentidos Aguçados, nova rolagem: {n2} ≤ {chance}: o ataque FALHA",
      "AvisoNovaPassa": "d100: {n} ≤ {chance}; Sentidos Aguçados, nova rolagem: {n2} > {chance}: o ataque não é afetado",
      "FaroNome": "Faro",
      "FaroFlavor": "Faro: a camuflagem total causa apenas {chance}% de falha.",
      "PorInterior": " (interior: sem camuflagem de luz)"
    },
    "Efeitos": {
      "IconeLeve": {
        "Nome": "Ícone do efeito Camuflagem leve"
      },
      "IconeTotal": {
        "Nome": "Ícone do efeito Camuflagem total"
      },
      "Icone": {
        "Dica": "Aplicado aos efeitos de luz (novos e já existentes)."
      }
    },
    "Interior": {
      "Tipo": "Interior (escurece e suprime clima)",
      "FIELDS": {
        "escuridao": {
          "label": "Escuridão do interior",
          "hint": "Nível de escuridão (0 a 1) na região inteira, na tela e no cálculo das camuflagens. Nunca fica mais clara que a da cena."
        },
        "aplicarCamuflagem": {
          "label": "Aplicar camuflagens de luz",
          "hint": "Se marcado, a escuridão do interior gera Camuflagem leve/total nos tokens (e nos ataques). Desmarcado, o interior não aplica camuflagens de luz."
        }
      },
      "ClimaNome": "Suprimir clima (Interior)",
      "EscurecerNome": "Escurecer interior (Interior)"
    }
  },
  "T20LUZ": {
    "Title": "Efeitos de luz (camuflagem)",
    "NoLightEffects": "Ignorar efeitos Camuflagem leve / Camuflagem total",
    "Settings": {
      "lightEffects": {
        "Name": "Aplicar efeitos Camuflagem leve / Camuflagem total",
        "Hint": "O GM ativo aplica automaticamente os efeitos conforme a iluminação do token. Eles também definem a camuflagem usada nos ataques."
      },
      "penumbraThreshold": {
        "Name": "Limite da penumbra",
        "Hint": "Nível de luz abaixo do qual o token fica com Camuflagem leve (penumbra). 1 = plena luz."
      },
      "darknessThreshold": {
        "Name": "Limite da escuridão",
        "Hint": "Nível de luz abaixo do qual o token fica com Camuflagem total (escuridão total)."
      }
    }
  }
};

function embutir() {
  foundry.utils.mergeObject(game.i18n.translations, foundry.utils.deepClone(TEXTOS), { inplace: true, overwrite: false });
}
H.once("i18nInit", embutir);
H.once("init", embutir);
